export type AmountValue = string;
export type NetworkValue = 'mainnet' | 'devnet' | 'testnet' | 'localnet';
export type DirectionValue = 'up' | 'down';
export type GameStatusValue = 'pending' | 'won' | 'lost' | 'void';
export type PlayDisabledReasonValue =
	| 'paused'
	| 'treasury_unconfigured'
	| 'treasury_key_missing'
	| 'treasury_key_mismatch'
	| 'treasury_low'
	| 'rpc_unavailable';
export type WithdrawalStatusValue = 'pending' | 'sent' | 'confirmed' | 'failed';

export interface ConfigDto {
	durationSeconds: number;
	stakeAmount: AmountValue;
	minWithdrawAmount: AmountValue;
	withdrawFee: AmountValue;
	withdrawFeeBps: number;
	referralFeeBps: number;
	network: NetworkValue;
	treasuryAddress: string | null;
	publicRpcUrl: string;
	decimals: number;
	playEnabled: boolean;
	playDisabledReason: PlayDisabledReasonValue | null;
}

export interface SessionUserDto {
	wallet: string | null;
	name: string;
	avatar: string | null;
	registered: boolean;
	balance: AmountValue;
	solBalance: AmountValue;
	catBalance: AmountValue;
	totalWon: AmountValue;
	totalSpent: AmountValue;
	referralSolEarned: AmountValue;
	referralCatEarned: AmountValue;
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
	wallet: string | null;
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
	solBalance: AmountValue;
	catBalance: AmountValue;
	serverNowMs: number;
}

export interface GameStateDto {
	game: GameDto;
	balance: AmountValue;
	solBalance: AmountValue;
	catBalance: AmountValue;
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
	solBalance: AmountValue;
	catBalance: AmountValue;
	alreadyCredited: boolean;
	user: SessionUserDto;
}

export interface WithdrawResultDto {
	signature: string | null;
	confirmed: boolean;
	status: WithdrawalStatusValue;
	amount: AmountValue;
	fee: AmountValue;
	net: AmountValue;
	balance: AmountValue;
	solBalance: AmountValue;
	catBalance: AmountValue;
}

export interface GiftInviteDto {
	code: string;
	amount: AmountValue;
	claimed: boolean;
	claimedBy: string | null;
	createdAt: number;
}

export interface GiftInviteResultDto {
	invite: GiftInviteDto;
	balance: AmountValue;
	solBalance: AmountValue;
	catBalance: AmountValue;
}

export interface ReferralInfoDto {
	code: string;
	feeBps: number;
	referred: number;
	solEarned: AmountValue;
	catEarned: AmountValue;
	giftInvites: GiftInviteDto[];
}

export interface GiftPreviewDto {
	code: string;
	amount: AmountValue;
	claimed: boolean;
}

export interface ReferralPreviewDto {
	name: string;
	avatar: string | null;
	gift: GiftPreviewDto | null;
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
	withdrawalFees: AmountValue;
	referralPaidSol: AmountValue;
	solLedgerDelta: AmountValue;
	catLedgerDelta: AmountValue;
	userLiability: AmountValue;
	pendingPotential: AmountValue;
}

export interface AdminGameDto {
	id: string;
	wallet: string | null;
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
	fee: AmountValue;
	net: AmountValue;
	requestId: string | null;
	signature: string | null;
	lastValidBlockHeight: number | null;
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
