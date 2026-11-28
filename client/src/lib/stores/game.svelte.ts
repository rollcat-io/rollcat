import { browser } from '$app/env';
import { ICU_LOSSES_REQUIRED } from '$app/env/public';
import type {
	Direction,
	GameMode,
	GameStatus,
	GameView,
	Leaderboard,
	PublicConfig,
	RecentRoll,
	ResultFlash,
	RollStats,
	SessionUser
} from '#lib/game/types';
import { requestHeartbeat, requestLeaderboard, requestSocialFeed } from '#lib/api/game';
import { ICU_HOLD_MS, ICU_TRIGGER_DELAY_MS, ICU_EXIT_MS } from '#lib/game/icu';
import { getVisitorId } from '#lib/game/visitor';
import { demoStartAmount, DEMO_START_SOL, GameState } from './game-state.svelte';

export { DEMO_START_SOL };
export type { ActiveBet } from '#lib/game/bet';
import { attachLiveGame, placeBet, tickRound } from './game-round';

/** Commands and timers for the game; reactive state lives in GameState. */
export class GameStore extends GameState {
	private clock: ReturnType<typeof setInterval> | null = null;
	private socialClock: ReturnType<typeof setInterval> | null = null;
	private presenceClock: ReturnType<typeof setInterval> | null = null;
	private socialLoading = false;
	private resultTimer: ReturnType<typeof setTimeout> | null = null;
	private errorTimer: ReturnType<typeof setTimeout> | null = null;
	private icuStartTimer: ReturnType<typeof setTimeout> | null = null;
	private icuHoldTimer: ReturnType<typeof setTimeout> | null = null;
	private icuEndTimer: ReturnType<typeof setTimeout> | null = null;

	hydrate(input: {
		config: PublicConfig;
		session: SessionUser | null;
		leaderboard: Leaderboard;
		recentGames: RecentRoll[];
		rollStats: RollStats;
		onlineCount: number;
		housePnlUnits: number;
		winningsAvailableUnits: number | null;
		pendingGame: GameView | null;
		serverNow: number;
		demoMode: boolean;
	}): void {
		this.config = input.config;
		this.leaderboard = input.leaderboard;
		this.recentGames = input.demoMode ? [] : input.recentGames;
		this.rollStats = input.demoMode
			? { wins: 0, losses: 0, up: 0, down: 0, side: 0 }
			: input.rollStats;
		this.onlineCount = input.demoMode ? 0 : input.onlineCount;
		this.housePnlUnits = input.demoMode ? 0 : input.housePnlUnits;
		this.winningsAvailableUnits = input.demoMode ? null : input.winningsAvailableUnits;
		this.serverOffset = input.serverNow - Date.now();
		this.now = input.serverNow;
		this.demoBalanceUnits = demoStartAmount(input.config.decimals);
		this.demoOnly = input.demoMode;
		this.mode = input.demoMode ? 'demo' : input.session ? 'live' : null;
		this.lastResult = null;
		this.active = null;
		this.lossStreak = 0;
		this.resetIcu();
		if (
			!input.demoMode &&
			input.session &&
			input.pendingGame &&
			input.pendingGame.status === 'pending'
		) {
			attachLiveGame(this, input.pendingGame);
		}
	}

	startClock(): void {
		if (this.clock) return;
		this.now = Date.now() + this.serverOffset;
		this.clock = setInterval(() => {
			this.now = Date.now() + this.serverOffset;
			tickRound(this);
		}, 100);

		if (!this.demoOnly) {
			this.startPresence();
			void this.refreshSocial();
			this.socialClock = setInterval(() => void this.refreshSocial(), 2500);
		}
	}

	private startPresence(): void {
		const visitorId = getVisitorId();
		if (!visitorId) return;
		this.onlineCount = Math.max(this.onlineCount, 1);
		void requestHeartbeat(visitorId);
		this.presenceClock = setInterval(() => void requestHeartbeat(visitorId), 20_000);
	}

	stopClock(): void {
		if (this.clock) clearInterval(this.clock);
		if (this.socialClock) clearInterval(this.socialClock);
		if (this.presenceClock) clearInterval(this.presenceClock);
		this.clock = null;
		this.socialClock = null;
		this.presenceClock = null;
		if (this.resultTimer) clearTimeout(this.resultTimer);
		if (this.errorTimer) clearTimeout(this.errorTimer);
		this.resultTimer = null;
		this.errorTimer = null;
		this.resetIcu();
	}

	setMode(mode: GameMode): void {
		if (this.demoOnly || this.active) return;
		if (mode === 'live' && !this.auth.session) {
			this.auth.openModal();
			return;
		}
		this.mode = mode;
		this.error = null;
	}

	enterLobby(): void {
		if (this.demoOnly || this.active) return;
		this.mode = null;
		this.lastResult = null;
	}

	onAuthenticated(): void {
		if (this.demoOnly) return;
		this.mode = 'live';
		this.error = null;
	}

	async logout(): Promise<void> {
		if (this.demoOnly || this.active) return;
		await this.auth.logout();
		this.mode = null;
		this.lastResult = null;
		this.demoBalanceUnits = demoStartAmount(this.config?.decimals ?? 9);
		this.lossStreak = 0;
		this.resetIcu();
	}

	resetDemo(): void {
		if (this.mode !== 'demo' || this.active) return;
		this.demoBalanceUnits = demoStartAmount(this.config?.decimals ?? 9);
		this.lastResult = null;
		this.error = null;
		this.lossStreak = 0;
		this.resetIcu();
	}

	openFunding(): void {
		if (this.demoOnly) return;
		if (!this.auth.session) {
			this.auth.openModal();
			return;
		}
		this.fundingOpen = true;
	}

	openDeposit(): void {
		if (this.demoOnly) return;
		this.fundingOpen = false;
		if (!this.auth.session) {
			this.auth.openModal();
			return;
		}
		this.depositOpen = true;
	}

	openWithdraw(): void {
		if (this.demoOnly) return;
		this.fundingOpen = false;
		if (!this.auth.session) {
			this.auth.openModal();
			return;
		}
		this.withdrawOpen = true;
	}

	async place(direction: Direction): Promise<void> {
		await placeBet(this, direction);
	}

	async refreshLeaderboard(): Promise<void> {
		if (this.demoOnly) return;
		const leaderboard = await requestLeaderboard().catch(() => null);
		if (leaderboard) this.leaderboard = leaderboard;
	}

	async refreshSocial(): Promise<void> {
		if (this.demoOnly || this.socialLoading) return;
		this.socialLoading = true;
		try {
			const feed = await requestSocialFeed();
			if (!feed) return;
			this.recentGames = feed.recentGames;
			this.rollStats = feed.stats;
			this.onlineCount = feed.onlineCount;
			this.housePnlUnits = feed.housePnlUnits;
			this.winningsAvailableUnits = feed.winningsAvailableUnits;
		} finally {
			this.socialLoading = false;
		}
	}

	/** Presents a settled round and auto-clears the flash. */
	showResult(result: ResultFlash): void {
		this.lastResult = result;
		if (this.resultTimer) clearTimeout(this.resultTimer);
		this.resultTimer = setTimeout(() => {
			this.lastResult = null;
		}, 3200);

		const icuQueued = this.trackLossStreak(result.status);
		if (icuQueued) {
			// The scream takes over from the normal loss stinger for the cutscene round.
			this.sound.play('icu-scream');
		} else if (result.status === 'won') {
			this.sound.play('win');
		} else if (result.status === 'lost') {
			this.sound.play(Math.random() < 0.22 ? 'lose-rage' : 'lose');
		}
	}

	/** Starts the return trip from the ICU. Safe to call repeatedly. */
	dismissIcu(): void {
		if (this.icuPhase !== 'shown') return;
		if (this.icuStartTimer) clearTimeout(this.icuStartTimer);
		if (this.icuHoldTimer) clearTimeout(this.icuHoldTimer);
		this.icuStartTimer = null;
		this.icuHoldTimer = null;
		this.icuPhase = 'closing';
		if (this.icuEndTimer) clearTimeout(this.icuEndTimer);
		this.icuEndTimer = setTimeout(() => {
			this.icuEndTimer = null;
			this.icuPhase = 'hidden';
		}, ICU_EXIT_MS);
	}

	private trackLossStreak(status: GameStatus): boolean {
		if (ICU_LOSSES_REQUIRED <= 0) return false;
		if (status === 'won') {
			this.lossStreak = 0;
			if (this.icuStartTimer) clearTimeout(this.icuStartTimer);
			this.icuStartTimer = null;
			return false;
		}
		if (status !== 'lost') return false;

		this.lossStreak += 1;
		if (this.lossStreak < ICU_LOSSES_REQUIRED) return false;

		// Start a fresh count so a long losing streak can send the player back
		// every N losses instead of on every subsequent one.
		this.lossStreak = 0;
		return this.queueIcu();
	}

	private queueIcu(): boolean {
		if (!browser) return false;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
		if (this.icuStartTimer) clearTimeout(this.icuStartTimer);
		this.icuStartTimer = setTimeout(() => {
			this.icuStartTimer = null;
			this.openIcu();
		}, ICU_TRIGGER_DELAY_MS);
		return true;
	}

	private openIcu(): void {
		// If the player was fast enough to start another round, let them play.
		if (this.icuPhase !== 'hidden' || this.active) return;
		if (this.icuEndTimer) clearTimeout(this.icuEndTimer);
		this.icuEndTimer = null;
		this.icuPhase = 'shown';
		this.icuHoldTimer = setTimeout(() => {
			this.icuHoldTimer = null;
			this.dismissIcu();
		}, ICU_HOLD_MS);
	}

	private resetIcu(): void {
		if (this.icuStartTimer) clearTimeout(this.icuStartTimer);
		if (this.icuHoldTimer) clearTimeout(this.icuHoldTimer);
		if (this.icuEndTimer) clearTimeout(this.icuEndTimer);
		this.icuStartTimer = null;
		this.icuHoldTimer = null;
		this.icuEndTimer = null;
		this.icuPhase = 'hidden';
	}

	fail(message: string, ms = 4500): void {
		this.error = message;
		if (this.errorTimer) clearTimeout(this.errorTimer);
		this.errorTimer = setTimeout(() => {
			this.error = null;
		}, ms);
	}
}
