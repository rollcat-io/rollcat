import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { ApiError, apiError, readJson, requireString } from '#lib/server/api';
import { getServerConfig } from '#lib/server/config';
import { getDb, getUserById, nowSec } from '#lib/server/db';
import { invalidateTreasuryBalance, verifyDepositTransaction } from '#lib/server/solana';

export const POST: RequestHandler = async ({ request, locals }) => {
	try {
		if (!locals.user) throw new ApiError(401, 'Log in to deposit');
		const body = await readJson<{ signature?: string }>(request);
		const signature = requireString(body.signature, 'Transaction signature', 128);
		const config = getServerConfig();
		const db = getDb();

		const deposit = await verifyDepositTransaction(config, signature, locals.user.wallet);
		const now = nowSec();
		try {
			db.transaction(() => {
				db.prepare<[string, number, string, number, number | null, number], unknown>(
					`INSERT INTO deposits (signature, user_id, wallet, lamports, block_time, created_at)
					 VALUES (?, ?, ?, ?, ?, ?)`
				).run(
					signature,
					locals.user!.id,
					locals.user!.wallet,
					deposit.lamports,
					deposit.blockTime,
					now
				);
				db.prepare<[string, number, number, number], unknown>(
					`INSERT INTO ledger (ref, user_id, kind, amount_lamports, game_id, created_at)
					 VALUES (?, ?, 'deposit', ?, NULL, ?)`
				).run(`deposit:${signature}`, locals.user!.id, deposit.lamports, now);
				db.prepare<[number, number, number], unknown>(
					`UPDATE users SET balance_lamports = balance_lamports + ?, updated_at = ? WHERE id = ?`
				).run(deposit.lamports, now, locals.user!.id);
			})();
		} catch (error) {
			const existing = db
				.prepare<[string, number], { lamports: number }>(
					'SELECT lamports FROM deposits WHERE signature = ? AND user_id = ?'
				)
				.get(signature, locals.user.id);
			if (!existing) throw error;
			const user = await getUserById(db, locals.user.id);
			return json(
				{
					alreadyCredited: true,
					lamports: existing.lamports,
					balanceLamports: user?.balance_lamports ?? locals.user.balance_lamports
				},
				{ headers: { 'cache-control': 'no-store' } }
			);
		}

		invalidateTreasuryBalance();
		const user = await getUserById(db, locals.user.id);
		return json(
			{
				lamports: deposit.lamports,
				balanceLamports: user?.balance_lamports ?? locals.user.balance_lamports,
				signature
			},
			{ headers: { 'cache-control': 'no-store' } }
		);
	} catch (error) {
		return apiError(error);
	}
};
