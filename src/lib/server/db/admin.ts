import type { Db } from './connection';
import type {
	AdminDepositRow,
	AdminGameRow,
	AdminSnapshot,
	AdminTotals,
	AdminWithdrawalRow
} from './types';

const TOTALS_QUERY = `SELECT
	(SELECT COUNT(*) FROM users) AS users,
	(SELECT COUNT(*) FROM games) AS games,
	(SELECT COUNT(*) FROM games WHERE status = 'pending') AS pending_games,
	(SELECT COUNT(*) FROM games WHERE status != 'pending') AS settled_games,
	(SELECT COALESCE(SUM(stake_lamports), 0) FROM games) AS total_stake,
	(SELECT COALESCE(SUM(fee_lamports), 0) FROM games) AS total_fee,
	(SELECT COALESCE(SUM(stake_lamports), 0) FROM games WHERE status IN ('won', 'lost')) AS settled_stake,
	(SELECT COALESCE(SUM(fee_lamports), 0) FROM games WHERE status IN ('won', 'lost')) AS settled_fee,
	(SELECT COALESCE(SUM(payout_lamports), 0) FROM games) AS total_payout,
	(SELECT COUNT(*) FROM deposits) AS deposits_count,
	(SELECT COALESCE(SUM(lamports), 0) FROM deposits) AS deposits_lamports,
	(SELECT COUNT(*) FROM withdrawals) AS withdrawals_count,
	(SELECT COUNT(*) FROM withdrawals WHERE status IN ('pending', 'sent')) AS pending_withdrawals,
	(SELECT COALESCE(SUM(balance_lamports), 0) FROM users) AS user_liability,
	(SELECT COALESCE(SUM(stake_lamports * 2), 0) FROM games WHERE status = 'pending') AS pending_potential`;

function mapTotals(row: Record<string, number>): AdminTotals {
	return {
		users: Number(row.users ?? 0),
		games: Number(row.games ?? 0),
		pendingGames: Number(row.pending_games ?? 0),
		settledGames: Number(row.settled_games ?? 0),
		totalStakeLamports: Number(row.total_stake ?? 0),
		totalFeeLamports: Number(row.total_fee ?? 0),
		settledStakeLamports: Number(row.settled_stake ?? 0),
		settledFeeLamports: Number(row.settled_fee ?? 0),
		totalPayoutLamports: Number(row.total_payout ?? 0),
		depositsCount: Number(row.deposits_count ?? 0),
		depositsLamports: Number(row.deposits_lamports ?? 0),
		withdrawalsCount: Number(row.withdrawals_count ?? 0),
		pendingWithdrawals: Number(row.pending_withdrawals ?? 0),
		userLiabilityLamports: Number(row.user_liability ?? 0),
		pendingPotentialLamports: Number(row.pending_potential ?? 0)
	};
}

export async function getAdminSnapshot(db: Db): Promise<AdminSnapshot> {
	const row = db.prepare<[], Record<string, number>>(TOTALS_QUERY).get() ?? {};
	const recentGames = db
		.prepare<[], AdminGameRow>(
			`SELECT id, wallet, direction, stake_lamports, fee_lamports, start_price, end_price,
				status, payout_lamports, created_at, settled_at
			 FROM games ORDER BY created_at DESC LIMIT 25`
		)
		.all();
	const recentDeposits = db
		.prepare<[], AdminDepositRow>(
			`SELECT signature, wallet, lamports, block_time, created_at
			 FROM deposits ORDER BY created_at DESC LIMIT 12`
		)
		.all();
	const recentWithdrawals = db
		.prepare<[], AdminWithdrawalRow>(
			`SELECT id, wallet, lamports, signature, status, created_at, error
			 FROM withdrawals ORDER BY created_at DESC LIMIT 12`
		)
		.all();

	return {
		totals: mapTotals(row),
		recentGames,
		recentDeposits,
		recentWithdrawals
	};
}
