<script lang="ts">
	import { useGameContext } from '#lib/game/context';
	import CatControl from './CatControl.svelte';

	const { auth, game, market } = useGameContext();

	const signedOut = $derived(!game.demoOnly && auth.session === null);
	const config = $derived(game.config);
	const livePaused = $derived(game.mode === 'live' && !config?.playEnabled);
	const waitingForPrice = $derived(market.price === null);
	const ticker = $derived(!game.demoOnly);
	const dockPadding = $derived(
		ticker
			? 'pb-[calc(60px+env(safe-area-inset-bottom,0px))] max-sm:pb-[calc(62px+env(safe-area-inset-bottom,0px))]'
			: 'pb-[calc(18px+env(safe-area-inset-bottom,0px))] max-sm:pb-[calc(20px+env(safe-area-inset-bottom,0px))]'
	);
</script>

<div
	class="dock pointer-events-none absolute inset-x-0 bottom-0 z-25 flex flex-col items-center gap-2.25 bg-[linear-gradient(0deg,rgba(5,3,12,0.96)_0%,rgba(5,3,12,0.72)_55%,transparent_100%)] px-4 pt-5 {dockPadding} max-sm:gap-2 max-sm:px-2.5 max-sm:pt-4"
	class:dock-roaming={game.catRoaming}
>
	<CatControl />
	<div
		class="pointer-events-auto flex min-h-3 items-center gap-1.75 text-center text-[8px] tracking-[0.22em] text-[#dce1ff]/35"
	>
		{#if !signedOut && livePaused}
			<span class="text-warn">{game.liveDisabledMessage}</span>
		{:else if !signedOut && waitingForPrice}
			<span>SYNCING PRICE FEED</span>
		{/if}
	</div>
</div>

<style>
	/* While the cat roams it must stay visible above the chart HUD. */
	.dock-roaming {
		z-index: 40;
		background: none;
	}
</style>
