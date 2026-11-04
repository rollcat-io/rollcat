import type { Direction } from '#lib/game/types';
import { calcDebitLamports, calcFeeLamports } from '#lib/game/economics';

import { ApiError } from './api';
import type { ServerConfig } from './config';
import { getUserById, mapGame, nowSec, type Db, type GameRow, type UserRow } from './db';
import { getPriceAt } from './price';

export interface CreatedGame {
	game: GameRow;
	user: UserRow;
}

function pendingForUser(db: Db, userId: number): GameRow | null {
	return (
		db
			.prepare<[number], GameRow>(
				`SELECT * FROM games WHERE user_id = ? AND status = 'pending' LIMIT 1`
			)
			.get(userId) ?? null
	);
}

export async function createGame(
	db: Db,
	config: ServerConfig,
	user: UserRow,
	direction: Direction
): Promise<CreatedGame> {
	const pending = pendingForUser(db, user.id);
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
		const racePending = pendingForUser(db, user.id);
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
