import { requestGameState } from '#lib/api/game';
import { GqlError } from '#lib/api/graphql';
import type { ActiveBet } from '#lib/game/bet';
import type { GameStore } from './game.svelte';
import { finishRound } from './game-finish';

/** Polls a live round until it settles, with retry/backoff for a slow feed. */
export async function pollLive(store: GameStore, bet: ActiveBet): Promise<void> {
	if (store.active?.id !== bet.id) return;
	store.settling = true;
	try {
		const data = await requestGameState(bet.id);
		if (store.active?.id !== bet.id) return;
		store.auth.updateBalance(data.balanceUnits, data.solBalanceUnits, data.catBalanceUnits);
		store.serverOffset = data.serverNow - Date.now();
		store.now = data.serverNow;
		if (data.game.status === 'pending') {
			store.nextPollAt = store.now + Math.max(300, data.retryAfterMs ?? 900);
			store.settling = false;
			return;
		}
		finishRound(store, bet, data.game.status, data.game.payoutUnits, data.game.endPrice);
	} catch (error) {
		if (store.active?.id !== bet.id) return;
		if (error instanceof GqlError && error.code === 'UNAUTHENTICATED') {
			store.active = null;
			store.settling = false;
			store.mode = null;
			await store.auth.logout();
			store.fail('Session expired. Log in again.');
			return;
		}
		store.settling = false;
		store.pollFailures += 1;
		store.nextPollAt = store.now + 1500;
		if (store.pollFailures === 4) {
			store.fail('Result delayed. Still checking the price feed.', 6000);
		}
		if (store.pollFailures > 45) {
			store.active = null;
			store.fail('Result is taking too long. Refresh to resume this round.', 8000);
		}
		console.warn('game poll failed', error);
	}
}
