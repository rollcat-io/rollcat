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
	wallet: string | null;
	name: string;
	avatar: string | null;
	/** True once the identity has a persisted account. */
	registered: boolean;
	/** Withdrawable SOL plus catSOL chips. */
	balanceUnits: number;
	solBalanceUnits: number;
	catBalanceUnits: number;
	totalWonUnits: number;
	totalSpentUnits: number;
	referralSolUnits: number;
	referralCatUnits: number;
	gamesPlayed: number;
}

export type PlayDisabledReason =
	| 'paused'
	| 'treasury_unconfigured'
	| 'treasury_key_missing'
	| 'treasury_key_mismatch'
	| 'treasury_low'
	| 'rpc_unavailable'
	| null;

export interface PublicConfig {
	durationSeconds: number;
	stakeAmount: number;
	minWithdrawAmount: number;
	withdrawFee: number;
	withdrawFeeBps: number;
	referralFeeBps: number;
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
	wallet: string | null;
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
	wallet: string | null;
	balanceUnits: number;
	solBalanceUnits: number;
	catBalanceUnits: number;
	totalWonUnits: number;
	totalSpentUnits: number;
	gamesPlayed: number;
}

export interface PlayResponse {
	game: GameView;
	balanceUnits: number;
	solBalanceUnits: number;
	catBalanceUnits: number;
	serverNow: number;
}

export interface GameResponse {
	game: GameView;
	balanceUnits: number;
	solBalanceUnits: number;
	catBalanceUnits: number;
	serverNow: number;
	retryAfterMs?: number;
}

export interface GiftInvite {
	code: string;
	amountUnits: number;
	claimed: boolean;
	claimedBy: string | null;
	createdAt: number;
}

export interface ReferralInfo {
	code: string;
	feeBps: number;
	referred: number;
	solEarnedUnits: number;
	catEarnedUnits: number;
	giftInvites: GiftInvite[];
}

export interface GiftInviteResult {
	invite: GiftInvite;
	balanceUnits: number;
	solBalanceUnits: number;
	catBalanceUnits: number;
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
	withdrawalFeesUnits: number;
	referralPaidSolUnits: number;
	solLedgerDeltaUnits: number;
	catLedgerDeltaUnits: number;
	userLiabilityUnits: number;
	pendingPotentialUnits: number;
}

export interface AdminGameRow {
	id: string;
	wallet: string | null;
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
	feeUnits: number;
	netUnits: number;
	requestId: string | null;
	signature: string | null;
	lastValidBlockHeight: number | null;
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
