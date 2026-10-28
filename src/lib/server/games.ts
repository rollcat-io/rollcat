import type { Direction, GameView, GameStatus } from '#lib/game/types';
import {
	calcDebitLamports,
	calcFeeLamports,
	calcPayoutLamports,
	resolveOutcome
} from '#lib/game/economics';
import { ApiError } from './api';
import type { ServerConfig } from './config';
import { getUserById, mapGame, nowSec, type Db, type GameRow, type UserRow } from './db';
import { getPriceAt } from './price';

export const SETTLE_BUFFER_MS = 2_000;
export const SETTLE_GRACE_SECONDS = 180;

export interface CreatedGame {
	game: GameRow;
	user: UserRow;
}

export async function createGame(
	db: Db,
	config: ServerConfig,
	user: UserRow,
	direction: Direction
): Promise<CreatedGame> {
	const pending = db
		.prepare<[number], GameRow>(
			`SELECT * FROM games WHERE user_id = ? AND status = 'pending' LIMIT 1`
		)
		.get(user.id);
	if (pending) {
		throw new ApiError(409, 'Finish your current round first', { game: mapGame(pending) });
	}

	const startTs = nowSec();
	let startPrice: number | null;
	try {
		startPrice = await getPriceAt('binance', startTs);
	} catch (error) {
		console.error('start price unavailable', error);
		throw new ApiError(503, 'Price feed unavailable. Try again.');
	}
	if (startPrice === null) {
		throw new ApiError(503, 'Could not resolve the start price. Try again.');
	}
	const endTs = startTs + config.durationSeconds;
	if (Date.now() / 1000 >= endTs) {
		throw new ApiError(503, 'Price feed was too slow. Try again.');
	}

	const feeLamports = calcFeeLamports(config.stakeLamports, config.feeBps);
	const debitLamports = calcDebitLamports(config.stakeLamports, config.feeBps);
	const id = crypto.randomUUID();
	const now = Date.now();
	const nowSeconds = Math.floor(now / 1000);

	let created: boolean;
	try {
		created = db.transaction(() => {
			const debit = db
				.prepare<[number, number, number, number, number], unknown>(
					`UPDATE users
					 SET balance_lamports = balance_lamports - ?,
					total_spent_lamports = total_spent_lamports + ?,
					updated_at = ?
					 WHERE id = ? AND balance_lamports >= ?`
				)
				.run(debitLamports, debitLamports, nowSeconds, user.id, debitLamports);
			if (debit.changes === 0) return false;

			db.prepare<
				[string, number, string, string, number, number, number, number, number, string, number],
				unknown
			>(
				`INSERT INTO games (
					id, user_id, wallet, direction, stake_lamports, fee_lamports,
					start_ts, end_ts, start_price, price_source, status, payout_lamports, created_at
				)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?)`
			).run(
				id,
				user.id,
				user.wallet,
				direction,
				config.stakeLamports,
				feeLamports,
				startTs,
				endTs,
				startPrice,
				'binance',
				nowSeconds
			);
			return true;
		})();
	} catch (error) {
		const racePending = db
			.prepare<[number], GameRow>(
				`SELECT * FROM games WHERE user_id = ? AND status = 'pending' LIMIT 1`
			)
			.get(user.id);
		if (racePending) {
			throw new ApiError(409, 'Finish your current round first', {
				game: mapGame(racePending)
			});
		}
		throw error;
	}

	if (!created) {
		throw new ApiError(400, 'Not enough balance for that round');
	}

	const game = db.prepare<[string], GameRow>('SELECT * FROM games WHERE id = ?').get(id);
	const updatedUser = await getUserById(db, user.id);
	if (!game || !updatedUser) throw new Error('Game creation failed');
	return { game, user: updatedUser };
}

export interface SettlementResult {
	game: GameRow;
	settled: boolean;
	retryAfterMs?: number;
}

/**
 * Called whenever a game is read. Settlement is idempotent: the ledger insert
 * gates the balance update, so concurrent requests cannot double-credit.
 */
export async function settleGameIfDue(db: Db, game: GameRow): Promise<SettlementResult> {
	if (game.status !== 'pending') {
		return { game, settled: true };
	}

	const endMs = game.end_ts * 1000;
	const now = Date.now();
	if (now < endMs + SETTLE_BUFFER_MS) {
		return { game, settled: false, retryAfterMs: Math.max(200, endMs + SETTLE_BUFFER_MS - now) };
	}

	let endPrice: number | null = null;
	let feedFailed = false;
	try {
		endPrice = await getPriceAt(game.price_source, game.end_ts);
	} catch (error) {
		console.warn('end price lookup failed', game.id, error);
		feedFailed = true;
	}

	if (endPrice === null) {
		if (feedFailed && now < endMs + SETTLE_GRACE_SECONDS * 1000) {
			return { game, settled: false, retryAfterMs: 1_200 };
		}
		if (now >= endMs + SETTLE_GRACE_SECONDS * 1000) {
			const voided = await voidGame(db, game);
			return { game: voided, settled: true };
		}
		return { game, settled: false, retryAfterMs: 1_000 };
	}

	const status = resolveOutcome(game.direction, game.start_price, endPrice);
	const payoutLamports = calcPayoutLamports(game.stake_lamports, status === 'won');
	const nowSecValue = Math.floor(now / 1000);
	const ledgerKind = status === 'won' ? 'win' : 'loss';

	db.transaction(() => {
		db.prepare<[string, number, number, number, string], unknown>(
			`UPDATE games
			 SET status = ?, end_price = ?, payout_lamports = ?, settled_at = ?
			 WHERE id = ? AND status = 'pending'`
		).run(status, endPrice, payoutLamports, nowSecValue, game.id);
		const credited = db
			.prepare<[string, number, string, number, string, number], unknown>(
				`INSERT OR IGNORE INTO ledger (ref, user_id, kind, amount_lamports, game_id, created_at)
				 VALUES (?, ?, ?, ?, ?, ?)`
			)
			.run(`settle:${game.id}`, game.user_id, ledgerKind, payoutLamports, game.id, nowSecValue);
		if (credited.changes > 0) {
			db.prepare<[number, number, number, number], unknown>(
				`UPDATE users
				 SET balance_lamports = balance_lamports + ?,
					total_won_lamports = total_won_lamports + ?,
					games_played = games_played + 1,
					updated_at = ?
				 WHERE id = ?`
			).run(payoutLamports, payoutLamports, nowSecValue, game.user_id);
		}
	})();

	const updated = db.prepare<[string], GameRow>('SELECT * FROM games WHERE id = ?').get(game.id);
	if (!updated) throw new Error('Game disappeared during settlement');
	return { game: updated, settled: true };
}

async function voidGame(db: Db, game: GameRow): Promise<GameRow> {
	const refund = game.stake_lamports + game.fee_lamports;
	const now = nowSec();
	db.transaction(() => {
		db.prepare<[number, string], unknown>(
			`UPDATE games SET status = 'void', settled_at = ? WHERE id = ? AND status = 'pending'`
		).run(now, game.id);
		const credited = db
			.prepare<[string, number, number, string, number], unknown>(
				`INSERT OR IGNORE INTO ledger (ref, user_id, kind, amount_lamports, game_id, created_at)
				 VALUES (?, ?, 'void-refund', ?, ?, ?)`
			)
			.run(`void:${game.id}`, game.user_id, refund, game.id, now);
		if (credited.changes > 0) {
			db.prepare<[number, number, number, number], unknown>(
				`UPDATE users
				 SET balance_lamports = balance_lamports + ?,
					total_spent_lamports = total_spent_lamports - ?,
					updated_at = ?
				 WHERE id = ?`
			).run(refund, refund, now, game.user_id);
		}
	})();
	const updated = db.prepare<[string], GameRow>('SELECT * FROM games WHERE id = ?').get(game.id);
	if (!updated) throw new Error('Game disappeared during void');
	return updated;
}

export function isSettled(status: GameStatus): boolean {
	return status !== 'pending';
}

export function gameView(game: GameRow): GameView {
	return mapGame(game);
}
