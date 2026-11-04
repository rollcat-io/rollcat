import type { GameStatus, GameView } from '#lib/game/types';
import { calcPayoutLamports, resolveOutcome } from '#lib/game/economics';

import { mapGame, nowSec, type Db, type GameRow } from './db';
import { getPriceAt } from './price';

export const SETTLE_BUFFER_MS = 2_000;
export const SETTLE_GRACE_SECONDS = 180;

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
