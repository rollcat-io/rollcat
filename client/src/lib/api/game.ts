import type {
	Candle,
	Direction,
	GameView,
	Leaderboard,
	RecentRoll,
	RollStats
} from '#lib/game/types';

import {
	GAME_QUERY,
	HEARTBEAT_MUTATION,
	LEADERBOARD_QUERY,
	MARKET_QUERY,
	PENDING_GAME_QUERY,
	PLAY_MUTATION,
	SOCIAL_QUERY
} from './documents';
import type {
	GameDto,
	GameStateDto,
	LeaderboardDto,
	MarketDto,
	PlayResultDto,
	RecentGameDto,
	RollStatsDto
} from './dto';
import { gql } from './graphql';
import {
	mapGame,
	mapLeaderboard,
	mapMarket,
	mapRecentRoll,
	mapRollStats,
	optionalUnits,
	toUnits
} from './mappers';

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

export async function requestPlaceBet(direction: Direction): Promise<PlayResponse> {
	const data = await gql<{ play: PlayResultDto }>(PLAY_MUTATION, { direction });
	return {
		game: mapGame(data.play.game),
		balanceUnits: toUnits(data.play.balance),
		serverNow: data.play.serverNowMs
	};
}

export async function requestPendingGame(): Promise<GameView | null> {
	const data = await gql<{ pendingGame: GameDto | null }>(PENDING_GAME_QUERY);
	return data.pendingGame ? mapGame(data.pendingGame) : null;
}

export async function requestGameState(id: string): Promise<GameResponse> {
	const data = await gql<{ game: GameStateDto }>(GAME_QUERY, { id });
	return {
		game: mapGame(data.game.game),
		balanceUnits: toUnits(data.game.balance),
		serverNow: data.game.serverNowMs,
		retryAfterMs: data.game.retryAfterMs ?? undefined
	};
}

export async function requestLeaderboard(): Promise<Leaderboard | null> {
	try {
		const data = await gql<{ leaderboard: LeaderboardDto }>(LEADERBOARD_QUERY);
		return mapLeaderboard(data.leaderboard);
	} catch {
		return null;
	}
}

export interface SocialFeed {
	recentGames: RecentRoll[];
	stats: RollStats;
	onlineCount: number;
	housePnlUnits: number;
	winningsAvailableUnits: number | null;
}

export async function requestSocialFeed(): Promise<SocialFeed | null> {
	try {
		const data = await gql<{
			rollStats: RollStatsDto;
			recentGames: RecentGameDto[];
			onlineCount: number;
			housePnl: string;
			winningsAvailable: string | null;
		}>(SOCIAL_QUERY);
		return {
			recentGames: data.recentGames.map(mapRecentRoll),
			stats: mapRollStats(data.rollStats),
			onlineCount: data.onlineCount,
			housePnlUnits: toUnits(data.housePnl),
			winningsAvailableUnits: optionalUnits(data.winningsAvailable)
		};
	} catch {
		return null;
	}
}

export async function requestHeartbeat(visitorId: string): Promise<void> {
	await gql<{ heartbeat: boolean }>(HEARTBEAT_MUTATION, { visitorId }).catch(() => undefined);
}

export async function requestMarket(
	limit = 260
): Promise<{ candles: Candle[]; serverNow: number } | null> {
	try {
		const data = await gql<{ market: MarketDto }>(MARKET_QUERY, { limit });
		if (!Array.isArray(data.market.candles)) return null;
		return mapMarket(data.market);
	} catch {
		return null;
	}
}
