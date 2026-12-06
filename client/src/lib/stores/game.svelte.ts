import { browser } from '$app/env';
import {
	CUTSCENE_CHANCE,
	CUTSCENE_DUBAI_ENABLED,
	CUTSCENE_GHOST_TV_ENABLED,
	CUTSCENE_ICU_ENABLED,
	CUTSCENE_OOGA_BOOGA_ENABLED,
	CUTSCENE_OURLANA_ENABLED,
	CUTSCENE_STOP_IT_BRO_ENABLED,
	CUTSCENE_WINNING_SON_ENABLED
} from '$app/env/public';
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
import { requestHeartbeat } from '#lib/api/game';
import { GAME_SUBSCRIPTION, SOCIAL_FEED_SUBSCRIPTION } from '#lib/api/documents';
import type { GameStateDto, SocialFeedDto } from '#lib/api/dto';
import {
	mapGame,
	mapLeaderboard,
	mapRecentRoll,
	mapRollStats,
	optionalUnits,
	toUnits
} from '#lib/api/mappers';
import type { GraphQLSocket } from '#lib/game/graphql-socket';
import { finishRound } from './game-finish';
import {
	CUTSCENES,
	STOP_IT_BRO_HOLD_MS,
	STOP_IT_BRO_TRIGGER_DELAY_MS,
	enabledCutsceneIds,
	type CutsceneId,
	type LossEventId
} from '#lib/game/cutscene';
import { getVisitorId } from '#lib/game/visitor';
import type { AuthStore } from './auth.svelte';
import { demoStartAmount, DEMO_START_SOL, GameState } from './game-state.svelte';
import type { MarketStore } from './market.svelte';
import type { SoundStore } from './sound.svelte';

export { DEMO_START_SOL };
export type { ActiveBet } from '#lib/game/bet';
import { attachLiveGame, placeBet, tickRound } from './game-round';

/** Commands and timers for the game; reactive state lives in GameState. */
export class GameStore extends GameState {
	private clock: ReturnType<typeof setInterval> | null = null;
	private presenceClock: ReturnType<typeof setInterval> | null = null;
	private gameSubscriptionId: string | null = null;
	private resultTimer: ReturnType<typeof setTimeout> | null = null;
	private errorTimer: ReturnType<typeof setTimeout> | null = null;
	private cutsceneStartTimer: ReturnType<typeof setTimeout> | null = null;
	private cutsceneCrackTimer: ReturnType<typeof setTimeout> | null = null;
	private cutsceneSoundTimer: ReturnType<typeof setTimeout> | null = null;
	private cutsceneHoldTimer: ReturnType<typeof setTimeout> | null = null;
	private cutsceneEndTimer: ReturnType<typeof setTimeout> | null = null;
	private catRoamTimer: ReturnType<typeof setTimeout> | null = null;
	private cutsceneBag: LossEventId[] = [];
	private readonly enabledCutscenes = enabledCutsceneIds({
		icu: CUTSCENE_ICU_ENABLED,
		'winning-son': CUTSCENE_WINNING_SON_ENABLED,
		'ghost-tv': CUTSCENE_GHOST_TV_ENABLED,
		'ooga-booga': CUTSCENE_OOGA_BOOGA_ENABLED,
		ourlana: CUTSCENE_OURLANA_ENABLED,
		dubai: CUTSCENE_DUBAI_ENABLED
	});
	private readonly enabledLossEvents: LossEventId[] = [
		...this.enabledCutscenes,
		...(CUTSCENE_STOP_IT_BRO_ENABLED ? (['stop-it-bro'] as const) : [])
	];

	constructor(
		auth: AuthStore,
		market: MarketStore,
		sound: SoundStore,
		private readonly socket: GraphQLSocket
	) {
		super(auth, market, sound);
	}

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
		this.cutsceneBag = [];
		this.resetCutscene();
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
			this.socket.subscribe<SocialFeedDto>({
				id: 'social-feed',
				query: SOCIAL_FEED_SUBSCRIPTION,
				field: 'socialFeed',
				onData: (feed) => this.applySocialFeed(feed)
			});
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
		if (this.presenceClock) clearInterval(this.presenceClock);
		this.clock = null;
		this.presenceClock = null;
		this.unwatchGame();
		this.socket.unsubscribe('social-feed');
		if (this.resultTimer) clearTimeout(this.resultTimer);
		if (this.errorTimer) clearTimeout(this.errorTimer);
		this.resultTimer = null;
		this.errorTimer = null;
		this.resetCutscene();
	}

	setMode(mode: GameMode): void {
		if (this.demoOnly || this.active) return;
		// Demo play only exists in demo-only deployments; live builds hide it.
		if (mode === 'demo' && !this.demoOnly) return;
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
		this.resetCutscene();
	}

	resetDemo(): void {
		if (this.mode !== 'demo' || this.active) return;
		this.demoBalanceUnits = demoStartAmount(this.config?.decimals ?? 9);
		this.lastResult = null;
		this.error = null;
		this.resetCutscene();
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
		if (!this.auth.session || this.auth.needsWallet) {
			this.auth.openModal();
			return;
		}
		this.depositOpen = true;
	}

	openWithdraw(): void {
		if (this.demoOnly) return;
		this.fundingOpen = false;
		if (!this.auth.session || this.auth.needsWallet) {
			this.auth.openModal();
			return;
		}
		if (!this.auth.session.registered) {
			this.depositOpen = true;
			return;
		}
		this.withdrawOpen = true;
	}

	async place(direction: Direction): Promise<void> {
		await placeBet(this, direction);
	}

	get hasGameSubscription(): boolean {
		return this.gameSubscriptionId !== null;
	}

	/** Subscribes to a live round so the server drives settlement. */
	watchGame(game: GameView): void {
		this.unwatchGame();
		if (!game.subscriptionToken) return;

		const id = `game:${game.id}`;
		this.gameSubscriptionId = id;
		this.socket.subscribe<GameStateDto>({
			id,
			query: GAME_SUBSCRIPTION,
			field: 'game',
			variables: { id: game.id, token: game.subscriptionToken },
			retry: false,
			onData: (data) => this.applyGameState(data),
			onError: () => this.onGameSubscriptionClosed(id),
			onComplete: () => this.onGameSubscriptionClosed(id)
		});
	}

	unwatchGame(): void {
		if (!this.gameSubscriptionId) return;
		const id = this.gameSubscriptionId;
		this.gameSubscriptionId = null;
		this.socket.unsubscribe(id);
	}

	private onGameSubscriptionClosed(id: string): void {
		if (this.gameSubscriptionId !== id) return;
		this.gameSubscriptionId = null;
		// Let the round clock fall back to a one-shot poll after the end buffer.
		this.nextPollAt = 0;
	}

	private applyGameState(data: GameStateDto): void {
		const bet = this.active;
		if (!bet || bet.mode !== 'live') return;

		const game = mapGame(data.game);
		if (game.id !== bet.id) return;

		this.auth.updateBalance(
			toUnits(data.balance),
			toUnits(data.solBalance),
			toUnits(data.catBalance)
		);
		this.serverOffset = data.serverNowMs - Date.now();
		this.now = data.serverNowMs;
		if (game.status === 'pending') return;

		finishRound(this, bet, game.status, game.payoutUnits, game.endPrice);
	}

	private applySocialFeed(feed: SocialFeedDto): void {
		this.recentGames = feed.recentGames.map(mapRecentRoll);
		this.rollStats = mapRollStats(feed.rollStats);
		this.leaderboard = mapLeaderboard(feed.leaderboard);
		this.onlineCount = feed.onlineCount;
		this.housePnlUnits = toUnits(feed.housePnl);
		this.winningsAvailableUnits = optionalUnits(feed.winningsAvailable);
	}

	/** Presents a settled round and auto-clears the flash. */
	showResult(result: ResultFlash): void {
		this.lastResult = result;
		if (this.resultTimer) clearTimeout(this.resultTimer);
		this.resultTimer = setTimeout(() => {
			this.lastResult = null;
		}, 3200);

		const event = this.maybeQueueLossEvent(result.status);
		if (event === 'stop-it-bro') {
			// The easter egg has no stinger of its own, so keep the music and play
			// the normal loss sound while the cat runs away.
			this.sound.play(Math.random() < 0.22 ? 'lose-rage' : 'lose');
		} else if (event) {
			// The scene brings its own stinger, so clear the background track for it.
			this.sound.suspendMusic();
			// Scenes that use a reveal stinger stay quiet until the camera lands.
			if (CUTSCENES[event].soundAt === 'trigger') {
				this.sound.play(CUTSCENES[event].sound);
			}
		} else if (result.status === 'won') {
			this.sound.play('win');
		} else if (result.status === 'lost') {
			this.sound.play(Math.random() < 0.22 ? 'lose-rage' : 'lose');
		}
	}

	/** Starts the return trip from the active cutscene. Safe to call repeatedly. */
	dismissCutscene(interrupted = false): void {
		if (this.cutscenePhase !== 'shown') return;
		if (interrupted && this.cutsceneId === 'ooga-booga') {
			this.sound.stop('ooga-booga');
		}
		if (interrupted && this.cutsceneId === 'ourlana') {
			this.sound.stop('ourlana-anthem');
		}
		if (interrupted && this.cutsceneId === 'dubai') {
			this.sound.stop('habibi-come-to-dubai');
		}
		if (this.cutsceneStartTimer) clearTimeout(this.cutsceneStartTimer);
		if (this.cutsceneCrackTimer) clearTimeout(this.cutsceneCrackTimer);
		if (this.cutsceneSoundTimer) clearTimeout(this.cutsceneSoundTimer);
		if (this.cutsceneHoldTimer) clearTimeout(this.cutsceneHoldTimer);
		this.cutsceneStartTimer = null;
		this.cutsceneCrackTimer = null;
		this.cutsceneSoundTimer = null;
		this.cutsceneHoldTimer = null;
		this.cutscenePhase = 'closing';
		if (this.cutsceneEndTimer) clearTimeout(this.cutsceneEndTimer);
		const exitMs = this.cutsceneId ? CUTSCENES[this.cutsceneId].exitMs : 0;
		this.cutsceneEndTimer = setTimeout(() => {
			this.cutsceneEndTimer = null;
			this.cutscenePhase = 'hidden';
			this.cutsceneId = null;
			this.sound.resumeMusic();
		}, exitMs);
	}

	/**
	 * Rolls for a loss event. The rotation bag hands out every cutscene and the
	 * roaming-cat easter egg once before any of them can come back around.
	 */
	private maybeQueueLossEvent(status: GameStatus): LossEventId | null {
		if (status !== 'lost') return null;
		if (CUTSCENE_CHANCE <= 0) return null;
		if (!browser) return null;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
		if (this.cutsceneStartTimer || this.cutscenePhase !== 'hidden' || this.catRoaming) return null;
		if (this.enabledLossEvents.length === 0) return null;
		if (Math.random() * 100 >= CUTSCENE_CHANCE) return null;

		const id = this.nextLossEvent();
		const delay =
			id === 'stop-it-bro' ? STOP_IT_BRO_TRIGGER_DELAY_MS : CUTSCENES[id].triggerDelayMs;
		this.cutsceneStartTimer = setTimeout(() => {
			this.cutsceneStartTimer = null;
			if (id === 'stop-it-bro') {
				this.beginCatRoam();
			} else {
				this.beginCutscene(id);
			}
		}, delay);
		return id;
	}

	private nextLossEvent(): LossEventId {
		if (this.cutsceneBag.length === 0) {
			this.cutsceneBag = [...this.enabledLossEvents];
			for (let i = this.cutsceneBag.length - 1; i > 0; i -= 1) {
				const j = Math.floor(Math.random() * (i + 1));
				[this.cutsceneBag[i], this.cutsceneBag[j]] = [this.cutsceneBag[j], this.cutsceneBag[i]];
			}
		}
		return this.cutsceneBag.pop() ?? this.enabledLossEvents[0];
	}

	/** Sends the cat dial darting around the screen instead of zooming out. */
	private beginCatRoam(): void {
		if (this.cutscenePhase !== 'hidden' || this.active || this.catRoaming) return;
		if (this.catRoamTimer) clearTimeout(this.catRoamTimer);
		this.catRoaming = true;
		this.catRoamTimer = setTimeout(() => {
			this.catRoamTimer = null;
			this.catRoaming = false;
		}, STOP_IT_BRO_HOLD_MS);
	}

	private beginCutscene(id: CutsceneId): void {
		// If the player was fast enough to start another round, let them play.
		if (this.cutscenePhase !== 'hidden') return;
		if (this.active) {
			this.sound.resumeMusic();
			return;
		}
		this.cutsceneId = id;
		const spec = CUTSCENES[id];
		if (spec.crackMs <= 0) {
			this.revealCutscene(id);
			return;
		}

		this.cutscenePhase = 'cracking';
		this.cutsceneCrackTimer = setTimeout(() => {
			this.cutsceneCrackTimer = null;
			this.revealCutscene(id);
		}, spec.crackMs);
	}

	private revealCutscene(id: CutsceneId): void {
		if (this.cutsceneId !== id) return;
		const spec = CUTSCENES[id];
		this.cutscenePhase = 'shown';
		if (spec.soundAt === 'reveal') {
			this.cutsceneSoundTimer = setTimeout(() => {
				this.cutsceneSoundTimer = null;
				if (this.cutscenePhase === 'shown' && this.cutsceneId === id) {
					this.sound.play(spec.sound);
				}
			}, spec.soundDelayMs);
		}
		if (this.cutsceneEndTimer) clearTimeout(this.cutsceneEndTimer);
		this.cutsceneEndTimer = null;
		this.cutsceneHoldTimer = setTimeout(() => {
			this.cutsceneHoldTimer = null;
			this.dismissCutscene();
		}, spec.holdMs);
	}

	private resetCutscene(): void {
		if (this.cutsceneStartTimer) clearTimeout(this.cutsceneStartTimer);
		if (this.cutsceneCrackTimer) clearTimeout(this.cutsceneCrackTimer);
		if (this.cutsceneSoundTimer) clearTimeout(this.cutsceneSoundTimer);
		if (this.cutsceneHoldTimer) clearTimeout(this.cutsceneHoldTimer);
		if (this.cutsceneEndTimer) clearTimeout(this.cutsceneEndTimer);
		if (this.catRoamTimer) clearTimeout(this.catRoamTimer);
		this.cutsceneStartTimer = null;
		this.cutsceneCrackTimer = null;
		this.cutsceneSoundTimer = null;
		this.cutsceneHoldTimer = null;
		this.cutsceneEndTimer = null;
		this.catRoamTimer = null;
		this.cutscenePhase = 'hidden';
		this.cutsceneId = null;
		this.catRoaming = false;
		this.sound.resumeMusic();
	}

	fail(message: string, ms = 4500): void {
		this.error = message;
		if (this.errorTimer) clearTimeout(this.errorTimer);
		this.errorTimer = setTimeout(() => {
			this.error = null;
		}, ms);
	}
}
