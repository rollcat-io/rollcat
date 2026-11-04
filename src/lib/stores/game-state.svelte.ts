import type { GameMode, Leaderboard, PublicConfig, ResultFlash } from '#lib/game/types';
import type { ActiveBet } from '#lib/game/bet';
import {
	betDeltaPercent,
	betIsTied,
	betIsWinning,
	betRemainingMs,
	betRoundProgress
} from '#lib/game/derived';
import { liveDisabledText } from '#lib/game/messages';
import type { AuthStore } from './auth.svelte';
import type { MarketStore } from './market.svelte';
import type { SoundStore } from './sound.svelte';

export const DEMO_START_LAMPORTS = 10_000_000_000;

/** Reactive game state and read-only derived values. */
export class GameState {
	config = $state<PublicConfig | null>(null);
	mode = $state<GameMode | null>(null);
	active = $state<ActiveBet | null>(null);
	lastResult = $state<ResultFlash | null>(null);
	leaderboard = $state<Leaderboard>({ winners: [], losers: [] });
	demoBalanceLamports = $state(DEMO_START_LAMPORTS);
	placing = $state(false);
	error = $state<string | null>(null);
	now = $state(Date.now());
	depositOpen = $state(false);
	withdrawOpen = $state(false);

	/** Internal round bookkeeping, shared with the round modules. */
	serverOffset = 0;
	nextPollAt = 0;
	pollFailures = 0;
	settling = false;

	readonly auth: AuthStore;
	readonly market: MarketStore;
	readonly sound: SoundStore;

	constructor(auth: AuthStore, market: MarketStore, sound: SoundStore) {
		this.auth = auth;
		this.market = market;
		this.sound = sound;
	}

	get balanceLamports(): number {
		if (this.mode === 'demo') return this.demoBalanceLamports;
		return this.auth.session?.balanceLamports ?? 0;
	}

	get currentPrice(): number | null {
		return this.market.price;
	}

	get remainingMs(): number {
		return betRemainingMs(this.active, this.now);
	}

	get roundProgress(): number {
		return betRoundProgress(this.active, this.config, this.remainingMs);
	}

	get isWinning(): boolean {
		return betIsWinning(this.active, this.market.price);
	}

	get isTied(): boolean {
		return betIsTied(this.active, this.market.price);
	}

	get deltaPercent(): number | null {
		return betDeltaPercent(this.active, this.market.price);
	}

	get canChooseMode(): boolean {
		return this.active === null;
	}

	get liveDisabledMessage(): string {
		return this.config ? liveDisabledText(this.config) : 'Live play is unavailable';
	}
}
