import type { Direction, GameView } from '#lib/game/types';
import { generateUUID } from '#lib/game/uuid';
import {
	calcDebitLamports,
	calcFeeLamports,
	calcPayoutLamports,
	resolveOutcome
} from '#lib/game/economics';
import { createDemoBet, liveBetFromGame, type ActiveBet } from '#lib/game/bet';
import { liveDisabledText } from '#lib/game/messages';
import { requestPlaceBet } from '#lib/game/requests';
import type { GameStore } from './game.svelte';
import { finishRound } from './game-finish';
import { pollLive } from './game-live';

export function attachLiveGame(store: GameStore, game: GameView): void {
	if (game.status !== 'pending') return;
	store.mode = 'live';
	store.active = liveBetFromGame(game);
	store.settling = false;
	store.pollFailures = 0;
	store.nextPollAt = 0;
}

export function tickRound(store: GameStore): void {
	const bet = store.active;
	if (!bet) return;
	const endMs = bet.endTs * 1000;
	if (bet.mode === 'demo') {
		if (store.now >= endMs + 950) settleDemo(store, bet);
		return;
	}
	if (store.now >= endMs + 1600 && !store.settling && store.now >= store.nextPollAt) {
		void pollLive(store, bet);
	}
}

export async function placeBet(store: GameStore, direction: Direction): Promise<void> {
	const config = store.config;
	if (!config || !store.mode || store.active || store.placing) return;
	if (store.mode === 'live' && !config.playEnabled) {
		store.fail(liveDisabledText(config));
		return;
	}
	if (store.mode === 'live' && !store.auth.session) {
		store.auth.openModal();
		return;
	}

	const debitLamports = calcDebitLamports(config.stakeLamports, config.feeBps);
	const feeLamports = calcFeeLamports(config.stakeLamports, config.feeBps);
	if (store.mode === 'demo' && store.demoBalanceLamports < debitLamports) {
		store.fail('Out of demo SOL. Reset the demo from the menu.');
		return;
	}
	if (store.mode === 'live' && store.balanceLamports < debitLamports) {
		store.fail('Not enough balance. Deposit SOL to keep playing.');
		return;
	}

	if (store.mode === 'demo') {
		placeDemo(store, direction, {
			stakeLamports: config.stakeLamports,
			feeLamports,
			debitLamports,
			durationSeconds: config.durationSeconds
		});
		return;
	}
	await placeLive(store, direction);
}

function placeDemo(
	store: GameStore,
	direction: Direction,
	bet: {
		stakeLamports: number;
		feeLamports: number;
		debitLamports: number;
		durationSeconds: number;
	}
): void {
	const price = store.market.price;
	if (price === null) {
		store.fail('Waiting for the price feed');
		return;
	}
	const startTs = Math.floor(store.now / 1000);
	const id = `demo-${generateUUID()}`;
	store.demoBalanceLamports -= bet.debitLamports;
	store.active = createDemoBet({
		id,
		direction,
		stakeLamports: bet.stakeLamports,
		feeLamports: bet.feeLamports,
		debitLamports: bet.debitLamports,
		startTs,
		endTs: startTs + bet.durationSeconds,
		entryPrice: price
	});
	store.error = null;
}

async function placeLive(store: GameStore, direction: Direction): Promise<void> {
	store.placing = true;
	store.error = null;
	try {
		const { status, data } = await requestPlaceBet(direction);
		if (status === 409 && data.game) {
			attachLiveGame(store, data.game);
			return;
		}
		if (status >= 400) throw new Error(data.error ?? 'Could not place that bet');
		if (!data.game || typeof data.balanceLamports !== 'number' || !data.serverNow) {
			throw new Error('Unexpected response from the game server');
		}
		store.serverOffset = data.serverNow - Date.now();
		store.now = data.serverNow;
		store.auth.updateBalance(data.balanceLamports);
		attachLiveGame(store, data.game);
	} catch (error) {
		store.fail(error instanceof Error ? error.message : 'Could not place that bet');
	} finally {
		store.placing = false;
	}
}

export function settleDemo(store: GameStore, bet: ActiveBet): void {
	if (store.active?.id !== bet.id) return;
	const endPrice = store.market.price ?? bet.entryPrice;
	const status = resolveOutcome(bet.direction, bet.entryPrice, endPrice);
	const payout = calcPayoutLamports(bet.stakeLamports, status === 'won');
	store.demoBalanceLamports += payout;
	finishRound(store, bet, status, payout, endPrice);
}
