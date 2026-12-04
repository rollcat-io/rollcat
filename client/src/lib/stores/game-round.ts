import type { Direction, GameView } from '#lib/game/types';
import { generateUUID } from '#lib/game/uuid';
import { calcPayoutUnits, formatTokenAmount, resolveOutcome } from '#lib/game/economics';
import { createDemoBet, liveBetFromGame, type ActiveBet } from '#lib/game/bet';
import { liveDisabledText } from '#lib/game/messages';
import { requestPendingGame, requestPlaceBet } from '#lib/api/game';
import { GqlError } from '#lib/api/graphql';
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
	store.watchGame(game);
}

export function tickRound(store: GameStore): void {
	const bet = store.active;
	if (!bet) return;
	const endMs = bet.endTs * 1000;
	if (bet.mode === 'demo') {
		if (store.now >= endMs + 950) settleDemo(store, bet);
		return;
	}
	// The subscription is the primary path; this is only a fallback when it
	// could not stay connected.
	if (
		!store.hasGameSubscription &&
		store.now >= endMs + 1600 &&
		!store.settling &&
		store.now >= store.nextPollAt
	) {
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

	const debitUnits = config.stakeAmount;
	if (store.mode === 'demo' && store.demoBalanceUnits < debitUnits) {
		store.fail(
			store.demoOnly
				? 'Out of demo SOL. Tap RESET to top up.'
				: 'Out of demo SOL. Reset the demo from the menu.'
		);
		return;
	}
	if (store.mode === 'live' && store.balanceUnits < debitUnits) {
		const stake = formatTokenAmount(debitUnits, config.decimals);
		store.fail(`Not enough balance. Each round costs ${stake} SOL — deposit to keep playing.`);
		return;
	}

	if (store.mode === 'demo') {
		placeDemo(store, direction, {
			stakeUnits: config.stakeAmount,
			debitUnits,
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
		stakeUnits: number;
		debitUnits: number;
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
	store.demoBalanceUnits -= bet.debitUnits;
	store.active = createDemoBet({
		id,
		direction,
		stakeUnits: bet.stakeUnits,
		debitUnits: bet.debitUnits,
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
		const data = await requestPlaceBet(direction);
		store.serverOffset = data.serverNow - Date.now();
		store.now = data.serverNow;
		store.auth.updateBalance(data.balanceUnits, data.solBalanceUnits, data.catBalanceUnits);
		attachLiveGame(store, data.game);
	} catch (error) {
		if (error instanceof GqlError && error.code === 'CONFLICT') {
			const pending = await requestPendingGame().catch(() => null);
			if (pending) {
				attachLiveGame(store, pending);
				return;
			}
		}
		store.fail(error instanceof Error ? error.message : 'Could not place that bet');
	} finally {
		store.placing = false;
	}
}

export function settleDemo(store: GameStore, bet: ActiveBet): void {
	if (store.active?.id !== bet.id) return;
	const endPrice = store.market.price ?? bet.entryPrice;
	const status = resolveOutcome(bet.direction, bet.entryPrice, endPrice);
	const payout = calcPayoutUnits(bet.stakeUnits, status === 'won');
	store.demoBalanceUnits += payout;
	finishRound(store, bet, status, payout, endPrice);
}
