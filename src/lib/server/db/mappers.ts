import type { GameView, SessionUser } from '#lib/game/types';

import type { GameRow, UserRow } from './types';

export function toSessionUser(row: UserRow): SessionUser {
	return {
		wallet: row.wallet,
		balanceUnits: row.balance_units,
		totalWonUnits: row.total_won_units,
		totalSpentUnits: row.total_spent_units,
		gamesPlayed: row.games_played
	};
}

export function mapGame(row: GameRow): GameView {
	return {
		id: row.id,
		direction: row.direction,
		stakeUnits: row.stake_units,
		debitUnits: row.stake_units,
		startTs: row.start_ts,
		endTs: row.end_ts,
		startPrice: row.start_price,
		endPrice: row.end_price,
		status: row.status,
		payoutUnits: row.payout_units
	};
}
