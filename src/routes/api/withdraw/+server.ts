import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { parseSolToLamports } from '#lib/game/economics';
import { ApiError, apiError, readJson } from '#lib/server/api';
import { getServerConfig } from '#lib/server/config';
import { getDb, getUserById, nowSec } from '#lib/server/db';
import {
	invalidateTreasuryBalance,
	parseTreasuryKeypair,
	sendSolFromTreasury
} from '#lib/server/solana';

const MIN_WITHDRAWAL_LAMPORTS = 1_000_000;

export const POST: RequestHandler = async ({ request, platform, locals }) => {
	try {
		if (!locals.user) throw new ApiError(401, 'Log in to withdraw');
		const body = await readJson<{ amountSol?: string | number; destination?: string }>(request);
		const lamports = parseSolToLamports(String(body.amountSol ?? ''));
		if (lamports === null || lamports < MIN_WITHDRAWAL_LAMPORTS) {
			throw new ApiError(400, 'Minimum withdrawal is 0.001 SOL');
		}
		if (lamports > locals.user.balance_lamports) {
			throw new ApiError(400, 'Withdrawal is larger than your balance');
		}

		const config = getServerConfig(platform);
		if (!parseTreasuryKeypair(config.treasuryPrivateKey)) {
			throw new ApiError(503, 'Withdrawals are temporarily unavailable');
		}

		const destination = String(body.destination ?? locals.user.wallet).trim();
		const db = getDb(platform);
		const id = crypto.randomUUID();
		const now = nowSec();

		const inserted = await db.batch([
			db
				.prepare(
					`UPDATE users
					 SET balance_lamports = balance_lamports - ?, updated_at = ?
					 WHERE id = ? AND balance_lamports >= ?`
				)
				.bind(lamports, now, locals.user.id, lamports),
			db
				.prepare(
					`INSERT INTO withdrawals (id, user_id, wallet, lamports, status, created_at, updated_at)
					 SELECT ?, ?, ?, ?, 'pending', ?, ?
					 WHERE changes() > 0`
				)
				.bind(id, locals.user.id, destination, lamports, now, now),
			db
				.prepare(
					`INSERT INTO ledger (ref, user_id, kind, amount_lamports, game_id, created_at)
					 SELECT ?, ?, 'withdraw', ?, NULL, ?
					 WHERE changes() > 0`
				)
				.bind(`withdraw:${id}`, locals.user.id, -lamports, now)
		]);

		if (Number(inserted[0]?.meta.changes ?? 0) === 0) {
			throw new ApiError(400, 'Not enough balance for that withdrawal');
		}

		try {
			const broadcast = await sendSolFromTreasury(config, destination, lamports);
			if (broadcast.failed) {
				await refundWithdrawal(db, locals.user.id, id, lamports, 'Transaction failed on-chain');
				throw new ApiError(502, 'The withdrawal failed on-chain. Your balance was refunded.');
			}
			await db
				.prepare(`UPDATE withdrawals SET signature = ?, status = ?, updated_at = ? WHERE id = ?`)
				.bind(broadcast.signature, broadcast.confirmed ? 'confirmed' : 'sent', nowSec(), id)
				.run();
			invalidateTreasuryBalance();
			const user = await getUserById(db, locals.user.id);
			return json(
				{
					signature: broadcast.signature,
					confirmed: broadcast.confirmed,
					balanceLamports: user?.balance_lamports ?? 0,
					lamports
				},
				{ headers: { 'cache-control': 'no-store' } }
			);
		} catch (error) {
			// Only refund when the transaction never got broadcast. A confirmation
			// timeout is intentionally not refunded to avoid a double payout.
			if (error instanceof ApiError) {
				await refundWithdrawal(db, locals.user.id, id, lamports, error.message);
			}
			throw error;
		}
	} catch (error) {
		return apiError(error);
	}
};

async function refundWithdrawal(
	db: D1Database,
	userId: number,
	id: string,
	lamports: number,
	reason: string
): Promise<void> {
	const now = nowSec();
	await db.batch([
		db
			.prepare(
				`INSERT OR IGNORE INTO ledger (ref, user_id, kind, amount_lamports, game_id, created_at)
				 VALUES (?, ?, 'withdraw-refund', ?, NULL, ?)`
			)
			.bind(`withdraw-refund:${id}`, userId, lamports, now),
		db
			.prepare(
				`UPDATE users SET balance_lamports = balance_lamports + ?, updated_at = ?
				 WHERE id = ? AND changes() > 0`
			)
			.bind(lamports, now, userId),
		db
			.prepare(`UPDATE withdrawals SET status = 'failed', error = ?, updated_at = ? WHERE id = ?`)
			.bind(reason.slice(0, 240), now, id)
	]);
}
