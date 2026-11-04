import type { GameStatus } from '#lib/game/types';

export interface UserRow {
	id: number;
	wallet: string;
	balance_lamports: number;
	total_won_lamports: number;
	total_spent_lamports: number;
	games_played: number;
	created_at: number;
	updated_at: number;
}

export interface GameRow {
	id: string;
	user_id: number;
	wallet: string;
	direction: 'up' | 'down';
	stake_lamports: number;
	fee_lamports: number;
	start_ts: number;
	end_ts: number;
	start_price: number;
	end_price: number | null;
	price_source: string;
	status: GameStatus;
	payout_lamports: number;
	created_at: number;
	settled_at: number | null;
}

export interface AdminGameRow {
	id: string;
	wallet: string;
	direction: 'up' | 'down';
	stake_lamports: number;
	fee_lamports: number;
	start_price: number | null;
	end_price: number | null;
	status: GameStatus;
	payout_lamports: number;
	created_at: number;
	settled_at: number | null;
}

export interface AdminDepositRow {
	signature: string;
	wallet: string;
	lamports: number;
	block_time: number | null;
	created_at: number;
}

export interface AdminWithdrawalRow {
	id: string;
	wallet: string;
	lamports: number;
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
	totalStakeLamports: number;
	totalFeeLamports: number;
	settledStakeLamports: number;
	settledFeeLamports: number;
	totalPayoutLamports: number;
	depositsCount: number;
	depositsLamports: number;
	withdrawalsCount: number;
	pendingWithdrawals: number;
	userLiabilityLamports: number;
	pendingPotentialLamports: number;
}

export interface AdminSnapshot {
	totals: AdminTotals;
	recentGames: AdminGameRow[];
	recentDeposits: AdminDepositRow[];
	recentWithdrawals: AdminWithdrawalRow[];
}
