<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { PageData } from './$types';
	import Seo from '#lib/components/Seo.svelte';
	import { ogImagePath } from '#lib/og/links';
	import BetControl from '#lib/components/BetControl.svelte';
	import BreakingNews from '#lib/components/BreakingNews.svelte';
	import Chart from '#lib/components/Chart.svelte';
	import DepositModal from '#lib/components/DepositModal.svelte';
	import DubaiOverlay from '#lib/components/cutscene/DubaiOverlay.svelte';
	import DubaiScene from '#lib/components/cutscene/DubaiScene.svelte';
	import ErrorToast from '#lib/components/ErrorToast.svelte';
	import FundingModal from '#lib/components/FundingModal.svelte';
	import InviteModal from '#lib/components/InviteModal.svelte';
	import IcuOverlay from '#lib/components/cutscene/IcuOverlay.svelte';
	import IcuScene from '#lib/components/cutscene/IcuScene.svelte';
	import GhostTvOverlay from '#lib/components/cutscene/GhostTvOverlay.svelte';
	import GhostTvScene from '#lib/components/cutscene/GhostTvScene.svelte';
	import OogaBoogaOverlay from '#lib/components/cutscene/OogaBoogaOverlay.svelte';
	import OogaBoogaScene from '#lib/components/cutscene/OogaBoogaScene.svelte';
	import OurlanaOverlay from '#lib/components/cutscene/OurlanaOverlay.svelte';
	import OurlanaScene from '#lib/components/cutscene/OurlanaScene.svelte';
	import ScreenCrack from '#lib/components/cutscene/ScreenCrack.svelte';
	import WinningSonOverlay from '#lib/components/cutscene/WinningSonOverlay.svelte';
	import WinningSonScene from '#lib/components/cutscene/WinningSonScene.svelte';
	import Leaderboard from '#lib/components/Leaderboard.svelte';
	import LoginModal from '#lib/components/LoginModal.svelte';
	import PriceHud from '#lib/components/PriceHud.svelte';
	import ProfileModal from '#lib/components/ProfileModal.svelte';
	import Reactor from '#lib/components/Reactor.svelte';
	import ResultFlash from '#lib/components/ResultFlash.svelte';
	import TopBar from '#lib/components/TopBar.svelte';
	import WithdrawModal from '#lib/components/WithdrawModal.svelte';
	import { setGameContext } from '#lib/game/context';
	import { layoutCutscene, toClipPath, type CutsceneLayout } from '#lib/game/cutscene';
	import { GraphQLSocket } from '#lib/game/graphql-socket';
	import { AuthStore } from '#lib/stores/auth.svelte';
	import { GameStore } from '#lib/stores/game.svelte';
	import { MarketStore } from '#lib/stores/market.svelte';
	import { SoundStore } from '#lib/stores/sound.svelte';

	let { data }: { data: PageData } = $props();

	const ogImage = new URL(ogImagePath('normal'), page.url.origin).href;

	const auth = new AuthStore();
	const socket = new GraphQLSocket();
	const market = new MarketStore(socket);
	const sound = new SoundStore();
	const game = new GameStore(auth, market, sound, socket);

	untrack(() => {
		auth.hydrate(data.session, data.isAdmin, data.config.network, data.referralCode, data.giftCode);
		market.seed(data.initialCandles);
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

	async function onAuthenticated(): Promise<void> {
		if (auth.isAdmin) {
			await goto(resolve('/admin'));
			return;
		}
		game.onAuthenticated();
	}

	let cutsceneLayout = $state<CutsceneLayout | null>(null);
	let cutsceneZoomed = $state(false);

	$effect(() => {
		if (game.cutscenePhase === 'hidden' || game.cutscenePhase === 'cracking' || !game.cutsceneId) {
			cutsceneLayout = null;
			return;
		}
		const id = game.cutsceneId;
		const update = (): void => {
			cutsceneLayout = layoutCutscene(id, window.innerWidth, window.innerHeight);
		};
		update();
		window.addEventListener('resize', update);
		return () => window.removeEventListener('resize', update);
	});

	$effect(() => {
		if (game.cutscenePhase !== 'shown' || !cutsceneLayout) {
			cutsceneZoomed = false;
			return;
		}
		const frame = requestAnimationFrame(() => {
			cutsceneZoomed = true;
		});
		return () => cancelAnimationFrame(frame);
	});

	const cutsceneStageStyle = $derived.by(() => {
		const zoom = `--cutscene-zoom-ms:${cutsceneLayout?.zoomMs ?? 2200}ms`;
		if (!cutsceneLayout) return zoom;
		const { stage } = cutsceneLayout;
		return [
			zoom,
			`--cutscene-tx:${stage.x.toFixed(2)}px`,
			`--cutscene-ty:${stage.y.toFixed(2)}px`,
			`--cutscene-scale:${stage.scale.toFixed(5)}`
		].join(';');
	});

	const cutsceneClip = $derived.by(() => {
		if (!cutsceneLayout) return 'inset(0% 0% 0% 0% round 0px)';
		if (!cutsceneZoomed) {
			return cutsceneLayout.id === 'winning-son'
				? 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)'
				: 'inset(0% 0% 0% 0% round 0px)';
		}
		return toClipPath(cutsceneLayout.clip);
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
			socket.close();
			sound.destroy();
		};
	});
</script>

<Seo
	title="ROLLCAT | SOL prediction"
	description="Roll with the cat. Call SOL up or down in the next 5 seconds. Double your SOL if you are right. Demo mode included. No smart contract."
	image={ogImage}
	url={page.url.origin}
/>

<main
	class="fixed inset-0 touch-manipulation overflow-hidden bg-ink"
	onpointerdown={() => sound.unlock()}
>
	<h1 class="sr-only">ROLLCAT — 5 second SOL up or down prediction game</h1>

	{#if cutsceneLayout && game.cutsceneId === 'icu'}
		<IcuScene layout={cutsceneLayout} phase={game.cutscenePhase} />
	{:else if cutsceneLayout && game.cutsceneId === 'winning-son'}
		<WinningSonScene layout={cutsceneLayout} phase={game.cutscenePhase} />
	{:else if cutsceneLayout && game.cutsceneId === 'ghost-tv'}
		<GhostTvScene layout={cutsceneLayout} phase={game.cutscenePhase} />
	{:else if cutsceneLayout && game.cutsceneId === 'ooga-booga'}
		<OogaBoogaScene layout={cutsceneLayout} phase={game.cutscenePhase} />
	{:else if cutsceneLayout && game.cutsceneId === 'ourlana'}
		<OurlanaScene layout={cutsceneLayout} phase={game.cutscenePhase} />
	{:else if cutsceneLayout && game.cutsceneId === 'dubai'}
		<DubaiScene layout={cutsceneLayout} phase={game.cutscenePhase} />
	{/if}

	<div
		class="game-screen absolute inset-0 z-50"
		class:cutscene-zoomed={cutsceneZoomed}
		style={cutsceneStageStyle}
		style:clip-path={cutsceneClip}
		inert={game.cutsceneOpen}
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
			<LoginModal {auth} {onAuthenticated} />
		{/if}
		{#if auth.profileOpen && auth.session && !data.demoMode}
			<ProfileModal session={auth.session} />
		{/if}
		{#if auth.inviteOpen && auth.session && !data.demoMode}
			<InviteModal />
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

		{#if game.cutsceneId === 'ghost-tv' && game.cutscenePhase !== 'hidden'}
			<ScreenCrack />
		{/if}
	</div>

	{#if cutsceneLayout && game.cutsceneId === 'icu'}
		<IcuOverlay
			layout={cutsceneLayout}
			phase={game.cutscenePhase}
			onDismiss={() => game.dismissCutscene()}
		/>
	{:else if cutsceneLayout && game.cutsceneId === 'winning-son'}
		<WinningSonOverlay
			layout={cutsceneLayout}
			phase={game.cutscenePhase}
			onDismiss={() => game.dismissCutscene()}
		/>
	{:else if cutsceneLayout && game.cutsceneId === 'ghost-tv'}
		<GhostTvOverlay
			layout={cutsceneLayout}
			phase={game.cutscenePhase}
			onDismiss={() => game.dismissCutscene()}
		/>
	{:else if cutsceneLayout && game.cutsceneId === 'ooga-booga'}
		<OogaBoogaOverlay
			layout={cutsceneLayout}
			phase={game.cutscenePhase}
			onDismiss={() => game.dismissCutscene(true)}
		/>
	{:else if cutsceneLayout && game.cutsceneId === 'ourlana'}
		<OurlanaOverlay
			layout={cutsceneLayout}
			phase={game.cutscenePhase}
			onDismiss={() => game.dismissCutscene(true)}
		/>
	{:else if cutsceneLayout && game.cutsceneId === 'dubai'}
		<DubaiOverlay
			layout={cutsceneLayout}
			phase={game.cutscenePhase}
			onDismiss={() => game.dismissCutscene(true)}
		/>
	{/if}
</main>

<style>
	.game-screen {
		position: absolute;
		inset: 0;
		z-index: 50;
		transform: translate(0px, 0px) scale(1);
		transform-origin: 0 0;
		transition:
			transform var(--cutscene-zoom-ms, 2200ms) cubic-bezier(0.7, 0, 0.24, 1),
			clip-path var(--cutscene-zoom-ms, 2200ms) cubic-bezier(0.7, 0, 0.24, 1);
	}

	.game-screen.cutscene-zoomed {
		transform: translate(var(--cutscene-tx, 0px), var(--cutscene-ty, 0px))
			scale(var(--cutscene-scale, 1));
		will-change: transform, clip-path;
	}

	@media (prefers-reduced-motion: reduce) {
		.game-screen {
			transition: none;
		}
	}
</style>
