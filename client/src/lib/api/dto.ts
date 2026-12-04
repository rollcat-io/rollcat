export type AmountValue = string;
export type NetworkValue = 'mainnet' | 'devnet' | 'testnet' | 'localnet';
export type DirectionValue = 'up' | 'down';
export type GameStatusValue = 'pending' | 'won' | 'lost' | 'void';
export type PlayDisabledReasonValue =
	'paused' | 'treasury_unconfigured' | 'treasury_low' | 'rpc_unavailable';
export type WithdrawalStatusValue = 'pending' | 'sent' | 'confirmed' | 'failed';

export interface ConfigDto {
	durationSeconds: number;
	stakeAmount: AmountValue;
	minWithdrawAmount: AmountValue;
	withdrawFee: AmountValue;
	withdrawFeeBps: number;
	network: NetworkValue;
	treasuryAddress: string | null;
	publicRpcUrl: string;
	decimals: number;
	playEnabled: boolean;
	playDisabledReason: PlayDisabledReasonValue | null;
}

export interface SessionUserDto {
	wallet: string;
	name: string;
	avatar: string | null;
	balance: AmountValue;
	totalWon: AmountValue;
	totalSpent: AmountValue;
	gamesPlayed: number;
}

export interface SessionDto {
	user: SessionUserDto;
	isAdmin: boolean;
}

export interface GameDto {
	id: string;
	subscriptionToken: string;
	direction: DirectionValue;
	stake: AmountValue;
	debit: AmountValue;
	startTs: number;
	endTs: number;
	startPrice: number;
	endPrice: number | null;
	startPriceTs: number;
	endPriceTs: number | null;
	status: GameStatusValue;
	payout: AmountValue;
}

export interface LeaderboardEntryDto {
	wallet: string;
	name: string;
	avatar: string | null;
	net: AmountValue;
	games: number;
}

export interface LeaderboardDto {
	winners: LeaderboardEntryDto[];
	losers: LeaderboardEntryDto[];
}

export interface RecentGameDto {
	id: string;
	name: string;
	avatar: string | null;
	direction: DirectionValue;
	stake: AmountValue;
	payout: AmountValue;
	status: GameStatusValue;
	startTs: number;
	endTs: number;
	startPrice: number;
	endPrice: number | null;
	startPriceTs: number;
	endPriceTs: number | null;
	settledAt: number | null;
}

export interface RollStatsDto {
	wins: number;
	losses: number;
	up: number;
	down: number;
	side: number;
}

export interface SocialFeedDto {
	rollStats: RollStatsDto;
	recentGames: RecentGameDto[];
	leaderboard: LeaderboardDto;
	onlineCount: number;
	housePnl: AmountValue;
	winningsAvailable: AmountValue | null;
}

export interface CandleDto {
	time: number;
	open: number;
	high: number;
	low: number;
	close: number;
	volume: number;
}

export interface MarketDto {
	candles: CandleDto[];
	source: string;
	serverNowMs: number;
}

export interface PlayResultDto {
	game: GameDto;
	balance: AmountValue;
	serverNowMs: number;
}

export interface GameStateDto {
	game: GameDto;
	balance: AmountValue;
	serverNowMs: number;
	retryAfterMs: number | null;
}

export interface LoginChallengeDto {
	nonce: string;
	message: string;
	expiresAt: number;
}

export interface AuthPayloadDto {
	token: string;
	user: SessionUserDto;
	isAdmin: boolean;
}

export interface DepositResultDto {
	signature: string;
	amount: AmountValue;
	balance: AmountValue;
	alreadyCredited: boolean;
}

export interface WithdrawResultDto {
	signature: string;
	confirmed: boolean;
	amount: AmountValue;
	fee: AmountValue;
	net: AmountValue;
	balance: AmountValue;
}

export interface TreasuryStatusDto {
	address: string | null;
	balance: AmountValue | null;
	liabilities: AmountValue;
	pendingPotential: AmountValue;
	buffer: AmountValue;
	required: AmountValue;
	surplus: AmountValue | null;
	paused: boolean;
	playEnabled: boolean;
	reason: PlayDisabledReasonValue | null;
	keyConfigured: boolean;
	keyMatchesAddress: boolean | null;
}

export interface ServerInfoDto {
	network: NetworkValue;
	adminWalletConfigured: boolean;
	treasuryConfigured: boolean;
	warnings: string[];
}

export interface AdminTotalsDto {
	users: number;
	games: number;
	pendingGames: number;
	settledGames: number;
	totalStake: AmountValue;
	settledStake: AmountValue;
	totalPayout: AmountValue;
	depositsCount: number;
	depositsUnits: AmountValue;
	withdrawalsCount: number;
	pendingWithdrawals: number;
	userLiability: AmountValue;
	pendingPotential: AmountValue;
}

export interface AdminGameDto {
	id: string;
	wallet: string;
	direction: DirectionValue;
	stake: AmountValue;
	startPrice: number | null;
	endPrice: number | null;
	status: GameStatusValue;
	payout: AmountValue;
	createdAt: number;
	settledAt: number | null;
}

export interface AdminDepositDto {
	signature: string;
	wallet: string;
	amount: AmountValue;
	blockTime: number | null;
	createdAt: number;
}

export interface AdminWithdrawalDto {
	id: string;
	wallet: string;
	amount: AmountValue;
	signature: string | null;
	status: WithdrawalStatusValue;
	error: string | null;
	createdAt: number;
}

export interface AdminOverviewDto {
	totals: AdminTotalsDto;
	recentGames: AdminGameDto[];
	recentDeposits: AdminDepositDto[];
	recentWithdrawals: AdminWithdrawalDto[];
	treasury: TreasuryStatusDto;
}

export interface BootstrapDto {
	config: ConfigDto;
	me: SessionDto | null;
	leaderboard: LeaderboardDto;
	rollStats: RollStatsDto;
	recentGames: RecentGameDto[];
	onlineCount: number;
	housePnl: AmountValue;
	winningsAvailable: AmountValue | null;
	market: MarketDto;
	pendingGame: GameDto | null;
}

export interface AdminBaseDto {
	me: SessionDto | null;
	config: ConfigDto;
	serverInfo: ServerInfoDto;
}
