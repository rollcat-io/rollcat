import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { parseSolToLamports } from '#lib/game/economics';
import { ApiError, apiError, readJson } from '#lib/server/api';
import { getServerConfig } from '#lib/server/config';
import { getDb, getUserById, nowSec, type Db } from '#lib/server/db';
import {
	invalidateTreasuryBalance,
	parseTreasuryKeypair,
	sendSolFromTreasury
} from '#lib/server/solana';

const MIN_WITHDRAWAL_LAMPORTS = 1_000_000;

export const POST: RequestHandler = async ({ request, locals }) => {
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

		const config = getServerConfig();
		if (!parseTreasuryKeypair(config.treasuryPrivateKey)) {
			throw new ApiError(503, 'Withdrawals are temporarily unavailable');
		}

		const destination = String(body.destination ?? locals.user.wallet).trim();
		const db = getDb();
		const id = crypto.randomUUID();
		const now = nowSec();

		const reserved = db.transaction(() => {
			const debit = db
				.prepare<[number, number, number, number], unknown>(
					`UPDATE users
					 SET balance_lamports = balance_lamports - ?, updated_at = ?
					 WHERE id = ? AND balance_lamports >= ?`
				)
				.run(lamports, now, locals.user!.id, lamports);
			if (debit.changes === 0) return false;

			db.prepare<[string, number, string, number, number, number], unknown>(
				`INSERT INTO withdrawals (id, user_id, wallet, lamports, status, created_at, updated_at)
				 VALUES (?, ?, ?, ?, 'pending', ?, ?)`
			).run(id, locals.user!.id, destination, lamports, now, now);
			db.prepare<[string, number, number, number], unknown>(
				`INSERT INTO ledger (ref, user_id, kind, amount_lamports, game_id, created_at)
				 VALUES (?, ?, 'withdraw', ?, NULL, ?)`
			).run(`withdraw:${id}`, locals.user!.id, -lamports, now);
			return true;
		})();

		if (!reserved) {
			throw new ApiError(400, 'Not enough balance for that withdrawal');
		}

		try {
			const broadcast = await sendSolFromTreasury(config, destination, lamports);
			if (broadcast.failed) {
				await refundWithdrawal(db, locals.user.id, id, lamports, 'Transaction failed on-chain');
				throw new ApiError(502, 'The withdrawal failed on-chain. Your balance was refunded.');
			}
			db.prepare<[string, string, number, string], unknown>(
				`UPDATE withdrawals SET signature = ?, status = ?, updated_at = ? WHERE id = ?`
			).run(broadcast.signature, broadcast.confirmed ? 'confirmed' : 'sent', nowSec(), id);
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
	db: Db,
	userId: number,
	id: string,
	lamports: number,
	reason: string
): Promise<void> {
	const now = nowSec();
	db.transaction(() => {
		const credited = db
			.prepare<[string, number, number, number], unknown>(
				`INSERT OR IGNORE INTO ledger (ref, user_id, kind, amount_lamports, game_id, created_at)
				 VALUES (?, ?, 'withdraw-refund', ?, NULL, ?)`
			)
			.run(`withdraw-refund:${id}`, userId, lamports, now);
		if (credited.changes > 0) {
			db.prepare<[number, number, number], unknown>(
				`UPDATE users SET balance_lamports = balance_lamports + ?, updated_at = ?
				 WHERE id = ?`
			).run(lamports, now, userId);
		}
		db.prepare<[string, number, string], unknown>(
			`UPDATE withdrawals SET status = 'failed', error = ?, updated_at = ? WHERE id = ?`
		).run(reason.slice(0, 240), now, id);
	})();
}
