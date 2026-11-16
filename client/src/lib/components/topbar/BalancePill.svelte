<script lang="ts">
	import { formatTokenAmount } from '#lib/game/economics';
	import type { GameMode } from '#lib/game/types';

	let {
		mode,
		balance,
		decimals,
		onclick
	}: { mode: GameMode; balance: number; decimals: number; onclick: () => void } = $props();
</script>

<button
	type="button"
	class="inline-flex h-9.5 cursor-pointer items-center gap-2 rounded-full border bg-panel/60 px-3.5 shadow-[inset_0_0_18px_rgba(61,255,192,0.06)] transition-[border-color,box-shadow] hover:border-neon/50 hover:shadow-[0_0_20px_rgba(61,255,192,0.12)] max-sm:h-8.5 max-sm:gap-1.5 max-sm:px-3 {mode ===
	'demo'
		? 'border-ice/30'
		: 'border-neon/25'}"
	{onclick}
	aria-label={mode === 'live' ? 'Deposit RC' : 'Demo balance'}
>
	<span
		class="relative size-5.5 shrink-0 overflow-hidden rounded-full border border-neon/45 bg-ink shadow-[0_0_10px_rgba(34,232,255,0.32)] max-sm:size-5"
		aria-hidden="true"
	>
		<img
			class="size-full rounded-full object-cover"
			src="/cat/cat-idle.webp"
			alt=""
			draggable="false"
		/>
	</span>
	<span
		class="font-display text-base leading-none font-bold tracking-[0.03em] text-[#f2fff9] tabular-nums max-sm:text-sm"
		>{formatTokenAmount(balance, decimals)}</span
	>
	{#if mode === 'live'}<span class="text-base leading-none text-neon" aria-hidden="true">+</span
		>{/if}
</button>
