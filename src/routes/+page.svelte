<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import type { PageData } from './$types';
	import BetControl from '#lib/components/BetControl.svelte';
	import Chart from '#lib/components/Chart.svelte';
	import DepositModal from '#lib/components/DepositModal.svelte';
	import ErrorToast from '#lib/components/ErrorToast.svelte';
	import Leaderboard from '#lib/components/Leaderboard.svelte';
	import LoginModal from '#lib/components/LoginModal.svelte';
	import PriceHud from '#lib/components/PriceHud.svelte';
	import ResultFlash from '#lib/components/ResultFlash.svelte';
	import TopBar from '#lib/components/TopBar.svelte';
	import WithdrawModal from '#lib/components/WithdrawModal.svelte';
	import { setGameContext } from '#lib/game/context';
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
		auth.hydrate(data.session, data.isAdmin);
		market.seed(data.initialCandles);
		game.hydrate({
			config: data.config,
			session: data.session,
			leaderboard: data.leaderboard,
			pendingGame: data.pendingGame,
			serverNow: data.serverNow
		});
	});

	setGameContext({ auth, game, market, sound });

	onMount(() => {
		sound.init();
		void auth.initAdapters();
		market.start();
		game.startClock();
		return () => {
			market.stop();
			game.stopClock();
			sound.destroy();
		};
	});
</script>

<main class="shell" onpointerdown={() => sound.unlock()}>
	<h1 class="sr-only">UPUPGO — 5 second SOL up or down prediction game</h1>
	<div class="backdrop" aria-hidden="true">
		<div class="top-glow"></div>
		<div class="grid"></div>
		<div class="scan"></div>
		<div class="vignette"></div>
	</div>

	<Chart />
	<TopBar />
	<PriceHud />
	<Leaderboard />
	<ResultFlash />
	<ErrorToast />
	<BetControl />

	{#if auth.modalOpen}
		<LoginModal {auth} onAuthenticated={() => game.onAuthenticated()} />
	{/if}
	{#if game.depositOpen}
		<DepositModal />
	{/if}
	{#if game.withdrawOpen}
		<WithdrawModal />
	{/if}
</main>

<style>
	.shell {
		position: fixed;
		inset: 0;
		overflow: hidden;
		background: #05030c;
		touch-action: manipulation;
	}
	.backdrop {
		position: absolute;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		background:
			radial-gradient(ellipse at 50% 0%, rgba(40, 19, 84, 0.5), transparent 55%),
			radial-gradient(ellipse at 12% 88%, rgba(255, 46, 136, 0.07), transparent 45%),
			radial-gradient(ellipse at 90% 82%, rgba(34, 232, 255, 0.06), transparent 45%), #05030c;
	}
	.top-glow {
		position: absolute;
		inset: -20% 10% auto;
		height: 55%;
		background: radial-gradient(ellipse at 50% 30%, rgba(164, 92, 255, 0.16), transparent 65%);
		filter: blur(40px);
	}
	.grid {
		position: absolute;
		inset: 0;
		opacity: 0.5;
		background-image:
			linear-gradient(rgba(34, 232, 255, 0.028) 1px, transparent 1px),
			linear-gradient(90deg, rgba(255, 46, 136, 0.022) 1px, transparent 1px);
		background-size: 72px 72px;
		mask-image: radial-gradient(ellipse at 50% 55%, #000 10%, transparent 76%);
	}
	.scan {
		position: absolute;
		inset: 0;
		opacity: 0.045;
		background: repeating-linear-gradient(180deg, #fff 0 1px, transparent 1px 3px);
		mix-blend-mode: overlay;
	}
	.vignette {
		position: absolute;
		inset: 0;
		background:
			linear-gradient(
				180deg,
				rgba(5, 3, 12, 0.3),
				transparent 16%,
				transparent 76%,
				rgba(5, 3, 12, 0.9)
			),
			radial-gradient(ellipse at 50% 50%, transparent 45%, rgba(2, 1, 6, 0.6) 100%);
	}
	@media (prefers-reduced-motion: reduce) {
		.scan {
			display: none;
		}
	}
</style>
