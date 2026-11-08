<script lang="ts">
	import { formatTokenAmount } from '#lib/game/economics';
	import type { GameMode } from '#lib/game/types';

	let {
		mode,
		balance,
		decimals,
		symbol,
		onclick
	}: { mode: GameMode; balance: number; decimals: number; symbol: string; onclick: () => void } =
		$props();
</script>

<button
	type="button"
	class="inline-flex cursor-pointer items-center gap-1.5 rounded-full border bg-panel/60 px-3 py-2 shadow-[inset_0_0_18px_rgba(61,255,192,0.06)] transition-[border-color,box-shadow] hover:border-neon/50 hover:shadow-[0_0_20px_rgba(61,255,192,0.12)] max-sm:px-2.5 max-sm:py-1.75 {mode ===
	'demo'
		? 'border-ice/30'
		: 'border-neon/25'}"
	{onclick}
	aria-label={mode === 'live' ? 'Deposit RINU' : 'Demo balance'}
>
	{#if mode === 'demo'}<span
			class="mr-0.5 rounded-full border border-ice/35 px-1.25 py-0.5 text-[8px] tracking-[0.2em] text-ice"
			>DEMO</span
		>{/if}
	<span
		class="relative size-4.5 shrink-0 overflow-hidden rounded-full border border-neon/45 bg-ink shadow-[0_0_8px_rgba(34,232,255,0.28)]"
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
		class="font-display text-base font-bold tracking-[0.04em] text-[#f2fff9] tabular-nums max-sm:text-sm"
		>{formatTokenAmount(balance, decimals)}</span
	>
	<span class="text-[9px] tracking-[0.18em] text-muted max-sm:hidden">{symbol}</span>
	{#if mode === 'live'}<span class="ml-0.5 text-sm leading-none text-neon" aria-hidden="true"
			>+</span
		>{/if}
</button>
