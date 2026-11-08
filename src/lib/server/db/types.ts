import type { GameStatus } from '#lib/game/types';

export interface UserRow {
	id: number;
	wallet: string;
	balance_units: number;
	total_won_units: number;
	total_spent_units: number;
	games_played: number;
	created_at: number;
	updated_at: number;
}

export interface GameRow {
	id: string;
	user_id: number;
	wallet: string;
	direction: 'up' | 'down';
	stake_units: number;
	start_ts: number;
	end_ts: number;
	start_price: number;
	end_price: number | null;
	price_source: string;
	status: GameStatus;
	payout_units: number;
	created_at: number;
	settled_at: number | null;
}

export interface AdminGameRow {
	id: string;
	wallet: string;
	direction: 'up' | 'down';
	stake_units: number;
	start_price: number | null;
	end_price: number | null;
	status: GameStatus;
	payout_units: number;
	created_at: number;
	settled_at: number | null;
}

export interface AdminDepositRow {
	signature: string;
	wallet: string;
	amount_units: number;
	block_time: number | null;
	created_at: number;
}

export interface AdminWithdrawalRow {
	id: string;
	wallet: string;
	amount_units: number;
	signature: string | null;
	status: string;
	created_at: number;
	error: string | null;
}

export interface AdminTotals {
	users: number;
	games: number;
	pendingGames: number;
	settledGames: number;
	totalStakeUnits: number;
	settledStakeUnits: number;
	totalPayoutUnits: number;
	depositsCount: number;
	depositsUnits: number;
	withdrawalsCount: number;
	pendingWithdrawals: number;
	userLiabilityUnits: number;
	pendingPotentialUnits: number;
}

export interface AdminSnapshot {
	totals: AdminTotals;
	recentGames: AdminGameRow[];
	recentDeposits: AdminDepositRow[];
	recentWithdrawals: AdminWithdrawalRow[];
}
