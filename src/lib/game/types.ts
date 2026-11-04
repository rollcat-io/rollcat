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
	balanceLamports: number;
	totalWonLamports: number;
	totalSpentLamports: number;
	gamesPlayed: number;
}

export type PlayDisabledReason =
	'paused' | 'treasury_unconfigured' | 'treasury_low' | 'rpc_unavailable' | null;

export interface PublicConfig {
	durationSeconds: number;
	feeBps: number;
	stakeLamports: number;
	network: 'mainnet' | 'testnet' | 'localnet';
	treasuryAddress: string | null;
	publicRpcUrl: string;
	playEnabled: boolean;
	playDisabledReason: PlayDisabledReason;
}

export interface GameView {
	id: string;
	direction: Direction;
	stakeLamports: number;
	feeLamports: number;
	debitLamports: number;
	startTs: number;
	endTs: number;
	startPrice: number;
	endPrice: number | null;
	status: GameStatus;
	payoutLamports: number;
}

export interface LeaderboardEntry {
	wallet: string;
	netLamports: number;
	games: number;
}

export interface Leaderboard {
	winners: LeaderboardEntry[];
	losers: LeaderboardEntry[];
}

export interface WalletSession {
	wallet: string;
	balanceLamports: number;
	totalWonLamports: number;
	totalSpentLamports: number;
	gamesPlayed: number;
}

export interface PlayResponse {
	game: GameView;
	balanceLamports: number;
	serverNow: number;
}

export interface GameResponse {
	game: GameView;
	balanceLamports: number;
	serverNow: number;
	retryAfterMs?: number;
}

export interface ResultFlash {
	status: GameStatus;
	direction: Direction;
	stakeLamports: number;
	payoutLamports: number;
	debitLamports: number;
	startPrice: number;
	endPrice: number | null;
	face: string;
	at: number;
}
