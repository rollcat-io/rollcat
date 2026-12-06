import type {
	AdminDepositRow,
	AdminGameRow,
	AdminSnapshot,
	AdminTotals,
	AdminWithdrawalRow,
	Candle,
	GameView,
	Leaderboard,
	PublicConfig,
	RecentRoll,
	RollStats,
	ServerInfo,
	SessionUser,
	TreasuryStatus
} from '#lib/game/types';

import type {
	AdminDepositDto,
	AdminGameDto,
	AdminOverviewDto,
	AdminTotalsDto,
	AdminWithdrawalDto,
	ConfigDto,
	GameDto,
	LeaderboardDto,
	MarketDto,
	RecentGameDto,
	RollStatsDto,
	ServerInfoDto,
	SessionUserDto,
	TreasuryStatusDto
} from './dto';

/** GraphQL amounts are decimal strings; UI arithmetic uses safe JS numbers. */
export function toUnits(value: string | number | null | undefined): number {
	if (value === null || value === undefined) return 0;
	const parsed = typeof value === 'number' ? value : Number(value);
	return Number.isFinite(parsed) ? parsed : 0;
}

export function optionalUnits(value: string | number | null | undefined): number | null {
	if (value === null || value === undefined) return null;
	return toUnits(value);
}

export function mapConfig(dto: ConfigDto): PublicConfig {
	return {
		durationSeconds: dto.durationSeconds,
		stakeAmount: toUnits(dto.stakeAmount),
		minWithdrawAmount: toUnits(dto.minWithdrawAmount),
		withdrawFee: toUnits(dto.withdrawFee),
		withdrawFeeBps: dto.withdrawFeeBps,
		referralFeeBps: dto.referralFeeBps,
		network: dto.network,
		treasuryAddress: dto.treasuryAddress,
		publicRpcUrl: dto.publicRpcUrl,
		decimals: dto.decimals,
		playEnabled: dto.playEnabled,
		playDisabledReason: dto.playDisabledReason
	};
}

export function mapSessionUser(dto: SessionUserDto): SessionUser {
	return {
		wallet: dto.wallet,
		name: dto.name,
		avatar: dto.avatar,
		registered: dto.registered,
		balanceUnits: toUnits(dto.balance),
		solBalanceUnits: toUnits(dto.solBalance),
		catBalanceUnits: toUnits(dto.catBalance),
		totalWonUnits: toUnits(dto.totalWon),
		totalSpentUnits: toUnits(dto.totalSpent),
		referralSolUnits: toUnits(dto.referralSolEarned),
		referralCatUnits: toUnits(dto.referralCatEarned),
		gamesPlayed: dto.gamesPlayed
	};
}

export function mapGame(dto: GameDto): GameView {
	return {
		id: dto.id,
		subscriptionToken: dto.subscriptionToken,
		direction: dto.direction,
		stakeUnits: toUnits(dto.stake),
		debitUnits: toUnits(dto.debit),
		startTs: dto.startTs,
		endTs: dto.endTs,
		startPrice: dto.startPrice,
		endPrice: dto.endPrice,
		startPriceTs: dto.startPriceTs,
		endPriceTs: dto.endPriceTs,
		status: dto.status,
		payoutUnits: toUnits(dto.payout)
	};
}

export function mapLeaderboard(dto: LeaderboardDto): Leaderboard {
	const entry = (item: LeaderboardDto['winners'][number]) => ({
		wallet: item.wallet,
		name: item.name,
		avatar: item.avatar,
		netUnits: toUnits(item.net),
		games: item.games
	});
	return {
		winners: dto.winners.map(entry),
		losers: dto.losers.map(entry)
	};
}

export function mapRecentRoll(dto: RecentGameDto): RecentRoll {
	return {
		id: dto.id,
		name: dto.name,
		avatar: dto.avatar,
		direction: dto.direction,
		stakeUnits: toUnits(dto.stake),
		payoutUnits: toUnits(dto.payout),
		status: dto.status,
		startTs: dto.startTs,
		endTs: dto.endTs,
		startPrice: dto.startPrice,
		endPrice: dto.endPrice,
		startPriceTs: dto.startPriceTs,
		endPriceTs: dto.endPriceTs,
		settledAt: dto.settledAt
	};
}

export function mapRollStats(dto: RollStatsDto): RollStats {
	return { wins: dto.wins, losses: dto.losses, up: dto.up, down: dto.down, side: dto.side };
}

export function mapMarket(dto: MarketDto): { candles: Candle[]; serverNow: number } {
	return {
		candles: dto.candles,
		serverNow: dto.serverNowMs
	};
}

export function mapServerInfo(dto: ServerInfoDto): ServerInfo {
	return {
		network: dto.network,
		adminWalletConfigured: dto.adminWalletConfigured,
		treasuryConfigured: dto.treasuryConfigured,
		warnings: dto.warnings
	};
}

export function mapTreasury(dto: TreasuryStatusDto): TreasuryStatus {
	return {
		address: dto.address,
		balanceUnits: optionalUnits(dto.balance),
		liabilitiesUnits: toUnits(dto.liabilities),
		pendingPotentialUnits: toUnits(dto.pendingPotential),
		bufferUnits: toUnits(dto.buffer),
		requiredUnits: toUnits(dto.required),
		surplusUnits: optionalUnits(dto.surplus),
		paused: dto.paused,
		playEnabled: dto.playEnabled,
		reason: dto.reason,
		keyConfigured: dto.keyConfigured,
		keyMatchesAddress: dto.keyMatchesAddress
	};
}

function mapTotals(dto: AdminTotalsDto): AdminTotals {
	return {
		users: dto.users,
		games: dto.games,
		pendingGames: dto.pendingGames,
		settledGames: dto.settledGames,
		totalStakeUnits: toUnits(dto.totalStake),
		settledStakeUnits: toUnits(dto.settledStake),
		totalPayoutUnits: toUnits(dto.totalPayout),
		depositsCount: dto.depositsCount,
		depositsUnits: toUnits(dto.depositsUnits),
		withdrawalsCount: dto.withdrawalsCount,
		pendingWithdrawals: dto.pendingWithdrawals,
		withdrawalFeesUnits: toUnits(dto.withdrawalFees),
		referralPaidSolUnits: toUnits(dto.referralPaidSol),
		solLedgerDeltaUnits: toUnits(dto.solLedgerDelta),
		catLedgerDeltaUnits: toUnits(dto.catLedgerDelta),
		userLiabilityUnits: toUnits(dto.userLiability),
		pendingPotentialUnits: toUnits(dto.pendingPotential)
	};
}

function mapAdminGame(dto: AdminGameDto): AdminGameRow {
	return {
		id: dto.id,
		wallet: dto.wallet,
		direction: dto.direction,
		stakeUnits: toUnits(dto.stake),
		startPrice: dto.startPrice,
		endPrice: dto.endPrice,
		status: dto.status,
		payoutUnits: toUnits(dto.payout),
		createdAt: dto.createdAt,
		settledAt: dto.settledAt
	};
}

function mapAdminDeposit(dto: AdminDepositDto): AdminDepositRow {
	return {
		signature: dto.signature,
		wallet: dto.wallet,
		amountUnits: toUnits(dto.amount),
		blockTime: dto.blockTime,
		createdAt: dto.createdAt
	};
}

function mapAdminWithdrawal(dto: AdminWithdrawalDto): AdminWithdrawalRow {
	return {
		id: dto.id,
		wallet: dto.wallet,
		amountUnits: toUnits(dto.amount),
		feeUnits: toUnits(dto.fee),
		netUnits: toUnits(dto.net),
		requestId: dto.requestId,
		signature: dto.signature,
		lastValidBlockHeight: dto.lastValidBlockHeight,
		status: dto.status,
		error: dto.error,
		createdAt: dto.createdAt
	};
}

export function mapAdminOverview(dto: AdminOverviewDto): {
	snapshot: AdminSnapshot;
	treasury: TreasuryStatus;
} {
	return {
		snapshot: {
			totals: mapTotals(dto.totals),
			recentGames: dto.recentGames.map(mapAdminGame),
			recentDeposits: dto.recentDeposits.map(mapAdminDeposit),
			recentWithdrawals: dto.recentWithdrawals.map(mapAdminWithdrawal)
		},
		treasury: mapTreasury(dto.treasury)
	};
}
