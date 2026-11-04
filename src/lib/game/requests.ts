import type { Direction, GameView, Leaderboard } from './types';

interface PlayResponse {
	game?: GameView;
	balanceLamports?: number;
	serverNow?: number;
	error?: string;
}

interface GameResponse {
	game?: GameView;
	balanceLamports?: number;
	retryAfterMs?: number;
	error?: string;
}

export interface ApiResult<T> {
	status: number;
	data: T;
}

export async function requestPlaceBet(direction: Direction): Promise<ApiResult<PlayResponse>> {
	const response = await fetch('/api/play', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ direction })
	});
	return { status: response.status, data: (await response.json()) as PlayResponse };
}

export async function requestGameState(id: string): Promise<ApiResult<GameResponse>> {
	const response = await fetch(`/api/games/${id}`, { cache: 'no-store' });
	return { status: response.status, data: (await response.json()) as GameResponse };
}

export async function requestLeaderboard(): Promise<Leaderboard | null> {
	const response = await fetch('/api/leaderboard', { cache: 'no-store' });
	if (!response.ok) return null;
	const data = (await response.json()) as Leaderboard;
	if (!Array.isArray(data.winners) || !Array.isArray(data.losers)) return null;
	return data;
}
