<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import type { PageData } from './$types';
	import BetControl from '#lib/components/BetControl.svelte';
	import BreakingNews from '#lib/components/BreakingNews.svelte';
	import Chart from '#lib/components/Chart.svelte';
	import DepositModal from '#lib/components/DepositModal.svelte';
	import ErrorToast from '#lib/components/ErrorToast.svelte';
	import FundingModal from '#lib/components/FundingModal.svelte';
	import IcuOverlay from '#lib/components/icu/IcuOverlay.svelte';
	import IcuScene from '#lib/components/icu/IcuScene.svelte';
	import Leaderboard from '#lib/components/Leaderboard.svelte';
	import LoginModal from '#lib/components/LoginModal.svelte';
	import PriceHud from '#lib/components/PriceHud.svelte';
	import Reactor from '#lib/components/Reactor.svelte';
	import ResultFlash from '#lib/components/ResultFlash.svelte';
	import TopBar from '#lib/components/TopBar.svelte';
	import WithdrawModal from '#lib/components/WithdrawModal.svelte';
	import { setGameContext } from '#lib/game/context';
	import { ICU_ZOOM_MS, layoutIcu, type IcuLayout } from '#lib/game/icu';
	import { AuthStore } from '#lib/stores/auth.svelte';
	import { GameStore } from '#lib/stores/game.svelte';
	import { MarketStore } from '#lib/stores/market.svelte';
	import { SoundStore } from '#lib/stores/sound.svelte';

	let { data }: { data: PageData } = $props();

	const auth = new AuthStore();
	const market = new MarketStore();
	const sound = new SoundStore();
	const game = new GameStore(auth, market, sound);

	untrack(() => {
		auth.hydrate(data.session, data.isAdmin, data.config.network);
		market.seed(data.initialCandles);
		market.setDirectFeed(data.demoMode);
		game.hydrate({
			config: data.config,
			session: data.session,
			leaderboard: data.leaderboard,
			recentGames: data.recentGames,
			rollStats: data.rollStats,
			onlineCount: data.onlineCount,
			housePnlUnits: data.housePnlUnits,
			winningsAvailableUnits: data.winningsAvailableUnits,
			pendingGame: data.pendingGame,
			serverNow: data.serverNow,
			demoMode: data.demoMode
		});
	});

	setGameContext({ auth, game, market, sound });

	let icuLayout = $state<IcuLayout | null>(null);
	let icuZoomed = $state(false);

	$effect(() => {
		if (game.icuPhase === 'hidden') {
			icuLayout = null;
			return;
		}
		const update = (): void => {
			icuLayout = layoutIcu(window.innerWidth, window.innerHeight);
		};
		update();
		window.addEventListener('resize', update);
		return () => window.removeEventListener('resize', update);
	});

	$effect(() => {
		if (game.icuPhase !== 'shown' || !icuLayout) {
			icuZoomed = false;
			return;
		}
		const frame = requestAnimationFrame(() => {
			icuZoomed = true;
		});
		return () => cancelAnimationFrame(frame);
	});

	const icuStageStyle = $derived.by(() => {
		const zoom = `--icu-zoom-ms:${ICU_ZOOM_MS}ms`;
		if (!icuLayout) return zoom;
		const { stage, clip } = icuLayout;
		return [
			zoom,
			`--icu-tx:${stage.x.toFixed(2)}px`,
			`--icu-ty:${stage.y.toFixed(2)}px`,
			`--icu-scale:${stage.scale.toFixed(5)}`,
			`--icu-clip-top:${clip.top.toFixed(3)}%`,
			`--icu-clip-right:${clip.right.toFixed(3)}%`,
			`--icu-clip-bottom:${clip.bottom.toFixed(3)}%`,
			`--icu-clip-left:${clip.left.toFixed(3)}%`,
			`--icu-clip-radius:${clip.radius.toFixed(2)}px`
		].join(';');
	});

	onMount(() => {
		sound.init();
		if (!data.demoMode) void auth.initWallets();
		market.start();
		game.startClock();
		// Warm the cat sprites so a round starts spinning without a blank frame.
		const preloads = ['/cat/cat-idle.webp', '/cat/cat-spin.webp'].map((src) => {
			const image = new Image();
			image.src = src;
			return image;
		});
		return () => {
			preloads.length = 0;
			auth.destroy();
			market.stop();
			game.stopClock();
			sound.destroy();
		};
	});
</script>

<main
	class="fixed inset-0 touch-manipulation overflow-hidden bg-ink"
	onpointerdown={() => sound.unlock()}
>
	<h1 class="sr-only">ROLLCAT — 5 second SOL up or down prediction game</h1>

	{#if icuLayout}
		<IcuScene layout={icuLayout} phase={game.icuPhase} />
	{/if}

	<div
		class="game-screen absolute inset-0 z-50"
		class:icu-zoomed={icuZoomed}
		style={icuStageStyle}
		inert={game.icuOpen}
	>
		<div class="pointer-events-none absolute inset-0 z-0 stage-backdrop" aria-hidden="true">
			<div
				class="absolute inset-x-[10%] top-[-20%] h-[55%] bg-[radial-gradient(ellipse_at_50%_30%,rgba(164,92,255,0.16),transparent_65%)] blur-2xl"
			></div>
			<div class="absolute inset-0 stage-grid opacity-50"></div>
			<div
				class="absolute inset-0 opacity-[0.045] mix-blend-overlay scanlines motion-reduce:hidden"
			></div>
			<div class="absolute inset-0 stage-vignette"></div>
		</div>

		<Chart />
		<TopBar />
		<PriceHud />
		<Reactor />
		{#if !data.demoMode}
			<Leaderboard />
		{/if}
		<ResultFlash />
		<ErrorToast />
		<BetControl />
		{#if !data.demoMode}
			<BreakingNews />
		{/if}

		{#if auth.modalOpen && !data.demoMode}
			<LoginModal {auth} onAuthenticated={() => game.onAuthenticated()} />
		{/if}
		{#if game.fundingOpen && !data.demoMode}
			<FundingModal />
		{/if}
		{#if game.depositOpen && !data.demoMode}
			<DepositModal />
		{/if}
		{#if game.withdrawOpen && !data.demoMode}
			<WithdrawModal />
		{/if}
	</div>

	{#if icuLayout}
		<IcuOverlay layout={icuLayout} phase={game.icuPhase} onDismiss={() => game.dismissIcu()} />
	{/if}
</main>

<style>
	.game-screen {
		position: absolute;
		inset: 0;
		z-index: 50;
		transform: translate(0px, 0px) scale(1);
		transform-origin: 0 0;
		clip-path: inset(0% 0% 0% 0% round 0px);
		transition:
			transform var(--icu-zoom-ms, 2200ms) cubic-bezier(0.7, 0, 0.24, 1),
			clip-path var(--icu-zoom-ms, 2200ms) cubic-bezier(0.7, 0, 0.24, 1);
	}

	.game-screen.icu-zoomed {
		transform: translate(var(--icu-tx, 0px), var(--icu-ty, 0px)) scale(var(--icu-scale, 1));
		clip-path: inset(
			var(--icu-clip-top, 0%) var(--icu-clip-right, 0%) var(--icu-clip-bottom, 0%)
				var(--icu-clip-left, 0%) round var(--icu-clip-radius, 0px)
		);
		will-change: transform, clip-path;
	}

	@media (prefers-reduced-motion: reduce) {
		.game-screen {
			transition: none;
		}
	}
</style>
