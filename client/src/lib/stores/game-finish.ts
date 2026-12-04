import type { GameStatus } from '#lib/game/types';
import type { ActiveBet } from '#lib/game/bet';
import { buildResultFlash } from '#lib/game/result';
import type { GameStore } from './game.svelte';

/** Finalizes a round and presents the result. */
export function finishRound(
	store: GameStore,
	bet: ActiveBet,
	status: GameStatus,
	payout: number,
	endPrice: number | null
): void {
	if (store.active?.id !== bet.id) return;
	store.unwatchGame();
	store.active = null;
	store.settling = false;
	store.pollFailures = 0;
	store.showResult(buildResultFlash(bet, status, payout, endPrice));
}
