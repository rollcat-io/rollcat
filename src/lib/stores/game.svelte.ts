import type {
	Direction,
	GameMode,
	GameStatus,
	GameView,
	Leaderboard,
	PublicConfig,
	ResultFlash,
	SessionUser
} from '#lib/game/types';
import {
	calcDebitLamports,
	calcFeeLamports,
	calcPayoutLamports,
	isFlatline,
	resolveOutcome
} from '#lib/game/economics';
import type { AuthStore } from './auth.svelte';
import type { MarketStore } from './market.svelte';
import type { SoundStore } from './sound.svelte';

export const DEMO_START_LAMPORTS = 10_000_000_000;

const WIN_FACES = [
	'/faces/win/face-win-coomer.webp',
	'/faces/win/face-win-boomer.webp',
	'/faces/win/face-win-soy.webp'
];
const LOSE_FACES = [
	'/faces/lose/face-lose-cry.webp',
	'/faces/lose/face-lose-doomer.webp',
	'/faces/lose/face-lose-bogdanoff.webp',
	'/faces/lose/face-lose-rage.webp',
	'/faces/lose/face-lose-cope.webp'
];
const FLAT_FACES = [
	'/faces/flat/face-flat-wojak.webp',
	'/faces/flat/face-flat-soy.webp',
	'/faces/flat/face-flat-pepe.webp',
	'/faces/flat/face-smirk.webp'
];

export interface ActiveBet {
	id: string;
	mode: GameMode;
	direction: Direction;
	stakeLamports: number;
	feeLamports: number;
	debitLamports: number;
	startTs: number;
	endTs: number;
	entryPrice: number;
	winFace: string;
	loseFace: string;
	flatFace: string;
}

function facesFor(id: string): { winFace: string; loseFace: string; flatFace: string } {
	let hash = 2166136261;
	for (let i = 0; i < id.length; i += 1) {
		hash ^= id.charCodeAt(i);
		hash = Math.imul(hash, 16777619);
	}
	const positive = hash >>> 0;
	return {
		winFace: WIN_FACES[positive % WIN_FACES.length],
		loseFace: LOSE_FACES[(positive >>> 3) % LOSE_FACES.length],
		flatFace: FLAT_FACES[(positive >>> 7) % FLAT_FACES.length]
	};
}

function disabledText(config: PublicConfig): string {
	switch (config.playDisabledReason) {
		case 'paused':
			return 'Live play is paused';
		case 'treasury_unconfigured':
			return 'Live play is not configured';
		case 'treasury_low':
			return 'Live payouts are paused — house balance is low';
		case 'rpc_unavailable':
			return 'Solana is unreachable — live play paused';
		default:
			return 'Live play is unavailable';
	}
}

export class GameStore {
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

	private auth: AuthStore;
	private market: MarketStore;
	private sound: SoundStore;
	private serverOffset = 0;
	private clock: ReturnType<typeof setInterval> | null = null;
	private resultTimer: ReturnType<typeof setTimeout> | null = null;
	private errorTimer: ReturnType<typeof setTimeout> | null = null;
	private nextPollAt = 0;
	private pollFailures = 0;
	private settling = false;

	constructor(auth: AuthStore, market: MarketStore, sound: SoundStore) {
		this.auth = auth;
		this.market = market;
		this.sound = sound;
	}

	hydrate(input: {
		config: PublicConfig;
		session: SessionUser | null;
		leaderboard: Leaderboard;
		pendingGame: GameView | null;
		serverNow: number;
	}): void {
		this.config = input.config;
		this.leaderboard = input.leaderboard;
		this.serverOffset = input.serverNow - Date.now();
		this.now = input.serverNow;
		this.demoBalanceLamports = DEMO_START_LAMPORTS;
		this.mode = input.session ? 'live' : null;
		this.lastResult = null;
		this.active = null;
		if (input.session && input.pendingGame && input.pendingGame.status === 'pending') {
			this.attachLive(input.pendingGame);
		}
	}

	startClock(): void {
		if (this.clock) return;
		this.now = Date.now() + this.serverOffset;
		this.clock = setInterval(() => {
			this.now = Date.now() + this.serverOffset;
			this.tick();
		}, 100);
	}

	stopClock(): void {
		if (this.clock) clearInterval(this.clock);
		this.clock = null;
		if (this.resultTimer) clearTimeout(this.resultTimer);
		if (this.errorTimer) clearTimeout(this.errorTimer);
		this.resultTimer = null;
		this.errorTimer = null;
	}

	get balanceLamports(): number {
		if (this.mode === 'demo') return this.demoBalanceLamports;
		return this.auth.session?.balanceLamports ?? 0;
	}

	get currentPrice(): number | null {
		return this.market.price;
	}

	get remainingMs(): number {
		if (!this.active) return 0;
		return Math.max(0, this.active.endTs * 1000 - this.now);
	}

	get roundProgress(): number {
		if (!this.active || !this.config) return 0;
		const total = this.config.durationSeconds * 1000;
		return Math.min(1, Math.max(0, 1 - this.remainingMs / total));
	}

	get isWinning(): boolean {
		const price = this.market.price;
		if (!this.active || price === null) return false;
		return this.active.direction === 'up'
			? price > this.active.entryPrice
			: price < this.active.entryPrice;
	}

	get isTied(): boolean {
		const price = this.market.price;
		return Boolean(this.active && price !== null && price === this.active.entryPrice);
	}

	get deltaPercent(): number | null {
		const price = this.market.price;
		if (!this.active || price === null) return null;
		return ((price - this.active.entryPrice) / this.active.entryPrice) * 100;
	}

	get canChooseMode(): boolean {
		return this.active === null;
	}

	get liveDisabledMessage(): string {
		return this.config ? disabledText(this.config) : 'Live play is unavailable';
	}

	setMode(mode: GameMode): void {
		if (this.active) return;
		if (mode === 'live' && !this.auth.session) {
			this.auth.openModal();
			return;
		}
		this.mode = mode;
		this.error = null;
	}

	enterLobby(): void {
		if (this.active) return;
		this.mode = null;
		this.lastResult = null;
	}

	onAuthenticated(): void {
		this.mode = 'live';
		this.error = null;
	}

	async logout(): Promise<void> {
		if (this.active) return;
		await this.auth.logout();
		this.mode = null;
		this.lastResult = null;
		this.demoBalanceLamports = DEMO_START_LAMPORTS;
	}

	resetDemo(): void {
		if (this.mode !== 'demo' || this.active) return;
		this.demoBalanceLamports = DEMO_START_LAMPORTS;
		this.lastResult = null;
		this.error = null;
	}

	openDeposit(): void {
		if (!this.auth.session) {
			this.auth.openModal();
			return;
		}
		this.depositOpen = true;
	}

	openWithdraw(): void {
		if (!this.auth.session) {
			this.auth.openModal();
			return;
		}
		this.withdrawOpen = true;
	}

	async place(direction: Direction): Promise<void> {
		const config = this.config;
		if (!config || !this.mode || this.active || this.placing) return;
		if (this.mode === 'live' && !config.playEnabled) {
			this.fail(disabledText(config));
			return;
		}
		if (this.mode === 'live' && !this.auth.session) {
			this.auth.openModal();
			return;
		}

		const debitLamports = calcDebitLamports(config.stakeLamports, config.feeBps);
		const feeLamports = calcFeeLamports(config.stakeLamports, config.feeBps);
		if (this.mode === 'demo' && this.demoBalanceLamports < debitLamports) {
			this.fail('Out of demo SOL. Reset the demo from the menu.');
			return;
		}
		if (this.mode === 'live' && this.balanceLamports < debitLamports) {
			this.fail('Not enough balance. Deposit SOL to keep playing.');
			return;
		}

		if (this.mode === 'demo') {
			const price = this.market.price;
			if (price === null) {
				this.fail('Waiting for the price feed');
				return;
			}
			const startTs = Math.floor(this.now / 1000);
			const id = `demo-${crypto.randomUUID()}`;
			const faces = facesFor(id);
			this.demoBalanceLamports -= debitLamports;
			this.active = {
				id,
				mode: 'demo',
				direction,
				stakeLamports: config.stakeLamports,
				feeLamports,
				debitLamports,
				startTs,
				endTs: startTs + config.durationSeconds,
				entryPrice: price,
				...faces
			};
			this.error = null;
			return;
		}

		this.placing = true;
		this.error = null;
		try {
			const response = await fetch('/api/play', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ direction })
			});
			const data = (await response.json()) as {
				game?: GameView;
				balanceLamports?: number;
				serverNow?: number;
				error?: string;
			};
			if (!response.ok) {
				if (response.status === 409 && data.game) {
					this.attachLive(data.game);
					return;
				}
				throw new Error(data.error ?? 'Could not place that bet');
			}
			if (!data.game || typeof data.balanceLamports !== 'number' || !data.serverNow) {
				throw new Error('Unexpected response from the game server');
			}
			this.serverOffset = data.serverNow - Date.now();
			this.now = data.serverNow;
			this.auth.updateBalance(data.balanceLamports);
			this.attachLive(data.game);
		} catch (error) {
			this.fail(error instanceof Error ? error.message : 'Could not place that bet');
		} finally {
			this.placing = false;
		}
	}

	async refreshLeaderboard(): Promise<void> {
		try {
			const response = await fetch('/api/leaderboard', { cache: 'no-store' });
			if (!response.ok) return;
			const data = (await response.json()) as Leaderboard;
			if (Array.isArray(data.winners) && Array.isArray(data.losers)) this.leaderboard = data;
		} catch {
			// A stale leaderboard is harmless.
		}
	}

	private attachLive(game: GameView): void {
		if (game.status !== 'pending') return;
		const faces = facesFor(game.id);
		this.mode = 'live';
		this.active = {
			id: game.id,
			mode: 'live',
			direction: game.direction,
			stakeLamports: game.stakeLamports,
			feeLamports: game.feeLamports,
			debitLamports: game.debitLamports,
			startTs: game.startTs,
			endTs: game.endTs,
			entryPrice: game.startPrice,
			...faces
		};
		this.settling = false;
		this.pollFailures = 0;
		this.nextPollAt = 0;
	}

	private tick(): void {
		const bet = this.active;
		if (!bet) return;
		const endMs = bet.endTs * 1000;
		if (bet.mode === 'demo') {
			if (this.now >= endMs + 950) this.settleDemo(bet);
			return;
		}
		if (this.now >= endMs + 1600 && !this.settling && this.now >= this.nextPollAt) {
			void this.pollLive(bet);
		}
	}

	private settleDemo(bet: ActiveBet): void {
		if (this.active?.id !== bet.id) return;
		const endPrice = this.market.price ?? bet.entryPrice;
		const status = resolveOutcome(bet.direction, bet.entryPrice, endPrice);
		const payout = calcPayoutLamports(bet.stakeLamports, status === 'won');
		this.demoBalanceLamports += payout;
		this.finish(bet, status, payout, endPrice);
	}

	private async pollLive(bet: ActiveBet): Promise<void> {
		if (this.active?.id !== bet.id) return;
		this.settling = true;
		try {
			const response = await fetch(`/api/games/${bet.id}`, { cache: 'no-store' });
			const data = (await response.json()) as {
				game?: GameView;
				balanceLamports?: number;
				retryAfterMs?: number;
				error?: string;
			};
			if (!response.ok) {
				if (response.status === 401) {
					this.active = null;
					this.settling = false;
					this.mode = null;
					await this.auth.logout();
					this.fail('Session expired. Log in again.');
					return;
				}
				throw new Error(data.error ?? 'Could not read the result');
			}
			if (!data.game) throw new Error('Missing game result');
			if (typeof data.balanceLamports === 'number') {
				this.auth.updateBalance(data.balanceLamports);
			}
			if (data.game.status === 'pending') {
				this.nextPollAt = this.now + Math.max(300, data.retryAfterMs ?? 900);
				this.settling = false;
				return;
			}
			this.finish(bet, data.game.status, data.game.payoutLamports, data.game.endPrice);
		} catch (error) {
			if (this.active?.id !== bet.id) return;
			this.settling = false;
			this.pollFailures += 1;
			this.nextPollAt = this.now + 1500;
			if (this.pollFailures === 4) {
				this.fail('Result delayed. Still checking the price feed.', 6000);
			}
			if (this.pollFailures > 45) {
				this.active = null;
				this.fail('Result is taking too long. Refresh to resume this round.', 8000);
			}
			console.warn('game poll failed', error);
		}
	}

	private finish(
		bet: ActiveBet,
		status: GameStatus,
		payout: number,
		endPrice: number | null
	): void {
		if (this.active?.id !== bet.id) return;
		this.active = null;
		this.settling = false;
		this.pollFailures = 0;
		const flatline = isFlatline(status, bet.entryPrice, endPrice);
		this.lastResult = {
			status,
			direction: bet.direction,
			stakeLamports: bet.stakeLamports,
			payoutLamports: payout,
			debitLamports: bet.debitLamports,
			startPrice: bet.entryPrice,
			endPrice,
			face:
				status === 'won'
					? bet.winFace
					: status === 'lost' && !flatline
						? bet.loseFace
						: bet.flatFace,
			at: Date.now()
		};
		if (this.resultTimer) clearTimeout(this.resultTimer);
		this.resultTimer = setTimeout(() => {
			this.lastResult = null;
		}, 3200);

		if (status === 'won') this.sound.play('win');
		else if (status === 'lost') this.sound.play(Math.random() < 0.22 ? 'lose-rage' : 'lose');
		if (bet.mode === 'live') void this.refreshLeaderboard();
	}

	private fail(message: string, ms = 4500): void {
		this.error = message;
		if (this.errorTimer) clearTimeout(this.errorTimer);
		this.errorTimer = setTimeout(() => {
			this.error = null;
		}, ms);
	}
}
