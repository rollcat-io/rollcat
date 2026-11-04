import type { GameView, SessionUser } from '#lib/game/types';

import type { GameRow, UserRow } from './types';

export function toSessionUser(row: UserRow): SessionUser {
	return {
		wallet: row.wallet,
		balanceLamports: row.balance_lamports,
		totalWonLamports: row.total_won_lamports,
		totalSpentLamports: row.total_spent_lamports,
		gamesPlayed: row.games_played
	};
}

export function mapGame(row: GameRow): GameView {
	return {
		id: row.id,
		direction: row.direction,
		stakeLamports: row.stake_lamports,
		feeLamports: row.fee_lamports,
		debitLamports: row.stake_lamports + row.fee_lamports,
		startTs: row.start_ts,
		endTs: row.end_ts,
		startPrice: row.start_price,
		endPrice: row.end_price,
		status: row.status,
		payoutLamports: row.payout_lamports
	};
}
