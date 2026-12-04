import type { Candle, Direction, GameView } from '#lib/game/types';

import {
	GAME_QUERY,
	HEARTBEAT_MUTATION,
	MARKET_QUERY,
	PENDING_GAME_QUERY,
	PLAY_MUTATION
} from './documents';
import type { GameDto, GameStateDto, MarketDto, PlayResultDto } from './dto';
import { gql } from './graphql';
import { mapGame, mapMarket, toUnits } from './mappers';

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

export async function requestPlaceBet(direction: Direction): Promise<PlayResponse> {
	const data = await gql<{ play: PlayResultDto }>(PLAY_MUTATION, { direction });
	return {
		game: mapGame(data.play.game),
		balanceUnits: toUnits(data.play.balance),
		solBalanceUnits: toUnits(data.play.solBalance),
		catBalanceUnits: toUnits(data.play.catBalance),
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
		solBalanceUnits: toUnits(data.game.solBalance),
		catBalanceUnits: toUnits(data.game.catBalance),
		serverNow: data.game.serverNowMs,
		retryAfterMs: data.game.retryAfterMs ?? undefined
	};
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
