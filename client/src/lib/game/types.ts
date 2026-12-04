export type Direction = 'up' | 'down';
export type GameStatus = 'pending' | 'won' | 'lost' | 'void';
export type GameMode = 'demo' | 'live';

export interface Candle {
	time: number;
	open: number;
	high: number;
	low: number;
	close: number;
	volume: number;
}

export interface SessionUser {
	wallet: string;
	name: string;
	avatar: string | null;
	balanceUnits: number;
	totalWonUnits: number;
	totalSpentUnits: number;
	gamesPlayed: number;
}

export type PlayDisabledReason =
	'paused' | 'treasury_unconfigured' | 'treasury_low' | 'rpc_unavailable' | null;

export interface PublicConfig {
	durationSeconds: number;
	stakeAmount: number;
	minWithdrawAmount: number;
	withdrawFee: number;
	withdrawFeeBps: number;
	network: 'mainnet' | 'testnet' | 'devnet' | 'localnet';
	treasuryAddress: string | null;
	publicRpcUrl: string;
	decimals: number;
	playEnabled: boolean;
	playDisabledReason: PlayDisabledReason;
}

export interface GameView {
	id: string;
	subscriptionToken: string;
	direction: Direction;
	stakeUnits: number;
	debitUnits: number;
	startTs: number;
	endTs: number;
	startPrice: number;
	endPrice: number | null;
	startPriceTs: number;
	endPriceTs: number | null;
	status: GameStatus;
	payoutUnits: number;
}

export interface LeaderboardEntry {
	wallet: string;
	name: string;
	avatar: string | null;
	netUnits: number;
	games: number;
}

export interface Leaderboard {
	winners: LeaderboardEntry[];
	losers: LeaderboardEntry[];
}

export interface RecentRoll {
	id: string;
	name: string;
	avatar: string | null;
	direction: Direction;
	stakeUnits: number;
	payoutUnits: number;
	status: GameStatus;
	startTs: number;
	endTs: number;
	startPrice: number;
	endPrice: number | null;
	startPriceTs: number;
	endPriceTs: number | null;
	settledAt: number | null;
}

export interface RollStats {
	wins: number;
	losses: number;
	up: number;
	down: number;
	side: number;
}

export interface WalletSession {
	wallet: string;
	balanceUnits: number;
	totalWonUnits: number;
	totalSpentUnits: number;
	gamesPlayed: number;
}

export interface PlayResponse {
	game: GameView;
	balanceUnits: number;
	serverNow: number;
}

export interface GameResponse {
	game: GameView;
	balanceUnits: number;
	serverNow: number;
	retryAfterMs?: number;
}

export interface ResultFlash {
	status: GameStatus;
	direction: Direction;
	stakeUnits: number;
	payoutUnits: number;
	debitUnits: number;
	startPrice: number;
	endPrice: number | null;
	face: string;
	at: number;
}

export interface ServerInfo {
	network: PublicConfig['network'];
	adminWalletConfigured: boolean;
	treasuryConfigured: boolean;
	warnings: string[];
}

export interface TreasuryStatus {
	address: string | null;
	balanceUnits: number | null;
	liabilitiesUnits: number;
	pendingPotentialUnits: number;
	bufferUnits: number;
	requiredUnits: number;
	surplusUnits: number | null;
	paused: boolean;
	playEnabled: boolean;
	reason: PlayDisabledReason;
	keyConfigured: boolean;
	keyMatchesAddress: boolean | null;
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

export interface AdminGameRow {
	id: string;
	wallet: string;
	direction: Direction;
	stakeUnits: number;
	startPrice: number | null;
	endPrice: number | null;
	status: GameStatus;
	payoutUnits: number;
	createdAt: number;
	settledAt: number | null;
}

export interface AdminDepositRow {
	signature: string;
	wallet: string;
	amountUnits: number;
	blockTime: number | null;
	createdAt: number;
}

export interface AdminWithdrawalRow {
	id: string;
	wallet: string;
	amountUnits: number;
	signature: string | null;
	status: 'pending' | 'sent' | 'confirmed' | 'failed';
	error: string | null;
	createdAt: number;
}

export interface AdminSnapshot {
	totals: AdminTotals;
	recentGames: AdminGameRow[];
	recentDeposits: AdminDepositRow[];
	recentWithdrawals: AdminWithdrawalRow[];
}
