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
	network: 'mainnet' | 'testnet' | 'localnet';
	treasuryAddress: string | null;
	publicRpcUrl: string;
	tokenMint: string | null;
	tokenDecimals: number;
	tokenSymbol: string;
	playEnabled: boolean;
	playDisabledReason: PlayDisabledReason;
}

export interface GameView {
	id: string;
	direction: Direction;
	stakeUnits: number;
	debitUnits: number;
	startTs: number;
	endTs: number;
	startPrice: number;
	endPrice: number | null;
	status: GameStatus;
	payoutUnits: number;
}

export interface LeaderboardEntry {
	wallet: string;
	netUnits: number;
	games: number;
}

export interface Leaderboard {
	winners: LeaderboardEntry[];
	losers: LeaderboardEntry[];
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
