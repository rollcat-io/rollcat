import { getContext, setContext } from 'svelte';
import type { AuthStore } from '#lib/stores/auth.svelte';
import type { GameStore } from '#lib/stores/game.svelte';
import type { MarketStore } from '#lib/stores/market.svelte';
import type { SoundStore } from '#lib/stores/sound.svelte';

export interface GameContext {
	auth: AuthStore;
	game: GameStore;
	market: MarketStore;
	sound: SoundStore;
}

const KEY = Symbol('roll-inu-game');

export function setGameContext(context: GameContext): void {
	setContext(KEY, context);
}

export function useGameContext(): GameContext {
	const context = getContext<GameContext>(KEY);
	if (!context) throw new Error('Game context is missing');
	return context;
}
