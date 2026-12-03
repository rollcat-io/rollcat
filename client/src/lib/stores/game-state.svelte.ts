import type {
	GameMode,
	Leaderboard,
	PublicConfig,
	RecentRoll,
	ResultFlash,
	RollStats
} from '#lib/game/types';
import { unitsPerToken } from '#lib/game/economics';
import type { ActiveBet } from '#lib/game/bet';
import type { CutsceneId, CutscenePhase } from '#lib/game/cutscene';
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

export const DEMO_START_SOL = 10;

export function demoStartAmount(decimals: number): number {
	return DEMO_START_SOL * unitsPerToken(decimals);
}

/** Reactive game state and read-only derived values. */
export class GameState {
	config = $state<PublicConfig | null>(null);
	mode = $state<GameMode | null>(null);
	demoOnly = $state(false);
	active = $state<ActiveBet | null>(null);
	lastResult = $state<ResultFlash | null>(null);
	leaderboard = $state<Leaderboard>({ winners: [], losers: [] });
	recentGames = $state<RecentRoll[]>([]);
	rollStats = $state<RollStats>({ wins: 0, losses: 0, up: 0, down: 0, side: 0 });
	onlineCount = $state(0);
	housePnlUnits = $state(0);
	winningsAvailableUnits = $state<number | null>(null);
	demoBalanceUnits = $state(0);
	cutsceneId = $state<CutsceneId | null>(null);
	cutscenePhase = $state<CutscenePhase>('hidden');
	/** Set while the cat easter egg has the dial darting around the screen. */
	catRoaming = $state(false);
	placing = $state(false);
	error = $state<string | null>(null);
	now = $state(Date.now());
	fundingOpen = $state(false);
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

	get balanceUnits(): number {
		if (this.mode === 'demo') return this.demoBalanceUnits;
		return this.auth.session?.balanceUnits ?? 0;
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

	get cutsceneOpen(): boolean {
		return this.cutscenePhase !== 'hidden';
	}
}
