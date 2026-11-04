<script lang="ts">
	import { useGameContext } from '#lib/game/context';
	import CatControl from './CatControl.svelte';

	const { auth, game, market } = useGameContext();

	const config = $derived(game.config);
	const betting = $derived(game.mode !== null);
	const livePaused = $derived(game.mode === 'live' && !config?.playEnabled);
	const waitingForPrice = $derived(market.price === null);
</script>

<div
	class="dock pointer-events-none absolute inset-x-0 bottom-0 z-[25] flex flex-col items-center gap-[9px] bg-[linear-gradient(0deg,rgba(5,3,12,0.96)_0%,rgba(5,3,12,0.72)_55%,transparent_100%)] px-4 pt-5 pb-[calc(18px_+_env(safe-area-inset-bottom,0px))] max-sm:gap-2 max-sm:px-2.5 max-sm:pt-4 max-sm:pb-[calc(12px_+_env(safe-area-inset-bottom,0px))]"
>
	{#if !betting}
		<div class="pointer-events-auto flex w-[min(620px,100%)] gap-3 max-sm:gap-[9px]">
			<button
				type="button"
				class="flex flex-1 cursor-pointer flex-col items-center gap-[5px] rounded-[14px] border border-ice/[0.32] bg-[#080514]/70 px-[18px] py-[15px] shadow-[inset_0_0_30px_rgba(34,232,255,0.05)] transition-[transform,border-color,box-shadow] hover:-translate-y-0.5 hover:border-ice/65 hover:shadow-[0_0_30px_rgba(34,232,255,0.12)] max-sm:px-2.5 max-sm:py-3"
				onclick={() => game.setMode('demo')}
			>
				<span
					class="font-display text-[19px] font-extrabold tracking-[0.2em] text-[#f2f5ff] max-sm:text-base"
					>DEMO</span
				>
				<span class="text-[8px] tracking-[0.22em] text-muted">10 SOL ON THE HOUSE</span>
			</button>
			<button
				type="button"
				class="flex flex-1 cursor-pointer flex-col items-center gap-[5px] rounded-[14px] border border-neon/[0.32] bg-[#080514]/70 px-[18px] py-[15px] shadow-[inset_0_0_30px_rgba(61,255,192,0.05)] transition-[transform,border-color,box-shadow] hover:-translate-y-0.5 hover:border-neon/65 hover:shadow-[0_0_30px_rgba(61,255,192,0.12)] max-sm:px-2.5 max-sm:py-3"
				onclick={() => auth.openModal()}
			>
				<span
					class="font-display text-[19px] font-extrabold tracking-[0.2em] text-[#f2f5ff] max-sm:text-base"
					>LOG IN</span
				>
				<span class="text-[8px] tracking-[0.22em] text-muted">PLAY FOR SOL</span>
			</button>
		</div>
	{:else}
		<CatControl />
		<div
			class="pointer-events-auto flex min-h-3 items-center gap-[7px] text-center text-[8px] tracking-[0.22em] text-[#dce1ff]/[0.35]"
		>
			{#if livePaused}
				<span class="text-warn">{game.liveDisabledMessage}</span>
			{:else if waitingForPrice}
				<span>SYNCING PRICE FEED</span>
			{:else}
				<span>{game.mode === 'demo' ? 'DEMO' : 'LIVE'}</span>
				<span class="opacity-40">·</span>
				<span
					>{config ? (config.feeBps / 100).toFixed(config.feeBps % 100 === 0 ? 0 : 1) : '1'}% FEE</span
				>
			{/if}
		</div>
	{/if}
</div>
