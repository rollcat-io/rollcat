<script lang="ts">
	import { useGameContext } from '#lib/game/context';
	import CatControl from './CatControl.svelte';
	import SolanaMark from './SolanaMark.svelte';

	const { auth, game, market } = useGameContext();

	const config = $derived(game.config);
	const betting = $derived(game.mode !== null);
	const roaming = $derived(game.catRoaming);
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
	class:dock-roaming={roaming}
>
	{#if !betting}
		<div class="pointer-events-auto flex w-[min(620px,100%)] gap-3 max-sm:gap-2.25">
			{#if game.demoOnly}
				<button
					type="button"
					class="flex flex-1 cursor-pointer flex-col items-center gap-1.25 rounded-[14px] border border-ice/32 bg-[#080514]/70 px-4.5 py-3.75 shadow-[inset_0_0_30px_rgba(34,232,255,0.05)] transition-[transform,border-color,box-shadow] hover:-translate-y-0.5 hover:border-ice/65 hover:shadow-[0_0_30px_rgba(34,232,255,0.12)] max-sm:px-2.5 max-sm:py-3"
					onclick={() => game.setMode('demo')}
				>
					<span
						class="font-display text-[19px] font-extrabold tracking-[0.2em] text-[#f2f5ff] max-sm:text-base"
						>DEMO</span
					>
					<span class="inline-flex items-center gap-1 text-[8px] tracking-[0.22em] text-muted"
						>10
						<SolanaMark size={9} /> ON THE HOUSE</span
					>
				</button>
			{/if}
			<button
				type="button"
				class="flex flex-1 cursor-pointer flex-col items-center gap-1.25 rounded-[14px] border border-neon/32 bg-[#080514]/70 px-4.5 py-3.75 shadow-[inset_0_0_30px_rgba(61,255,192,0.05)] transition-[transform,border-color,box-shadow] hover:-translate-y-0.5 hover:border-neon/65 hover:shadow-[0_0_30px_rgba(61,255,192,0.12)] max-sm:px-2.5 max-sm:py-3"
				onclick={() => (auth.session ? game.setMode('live') : auth.openModal())}
			>
				<span
					class="font-display text-[19px] font-extrabold tracking-[0.2em] text-[#f2f5ff] max-sm:text-base"
					>PLAY</span
				>
				<span class="text-[8px] tracking-[0.22em] text-muted">GUEST OR WALLET</span>
			</button>
		</div>
	{:else}
		<CatControl />
		<div
			class="pointer-events-auto flex min-h-3 items-center gap-1.75 text-center text-[8px] tracking-[0.22em] text-[#dce1ff]/35"
		>
			{#if livePaused}
				<span class="text-warn">{game.liveDisabledMessage}</span>
			{:else if waitingForPrice}
				<span>SYNCING PRICE FEED</span>
			{/if}
		</div>
	{/if}
</div>

<style>
	/* While the cat roams it must stay visible above the chart HUD. */
	.dock-roaming {
		z-index: 40;
		background: none;
	}
</style>
