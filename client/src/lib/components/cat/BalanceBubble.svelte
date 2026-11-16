<script lang="ts">
	import { formatTokenAmount } from '#lib/game/economics';

	let {
		balance,
		decimals,
		symbol,
		live = false
	}: { balance: number; decimals: number; symbol: string; live?: boolean } = $props();

	const label = $derived(live ? `${symbol} balance` : `Demo ${symbol} balance`);
</script>

<div
	class="relative inline-flex motion-safe:animate-bubble-in"
	role="status"
	aria-live="polite"
	title={label}
>
	<span class="sr-only">{label} </span>

	<div
		class="pointer-events-none absolute inset-0 rounded-[50%] border bg-[#080514]/88 backdrop-blur-[6px] {live
			? 'border-neon/35 shadow-[0_6px_20px_rgba(0,0,0,0.45),0_0_18px_rgba(61,255,192,0.16)]'
			: 'border-ice/35 shadow-[0_6px_20px_rgba(0,0,0,0.45),0_0_18px_rgba(34,232,255,0.14)]'}"
	></div>

	<span
		class="pointer-events-none absolute -bottom-1.5 -left-0.5 size-3 rounded-full border bg-[#080514] {live
			? 'border-neon/35'
			: 'border-ice/35'}"
		aria-hidden="true"
	></span>
	<span
		class="pointer-events-none absolute -bottom-4 -left-2 size-2 rounded-full border bg-[#080514] {live
			? 'border-neon/35'
			: 'border-ice/35'}"
		aria-hidden="true"
	></span>

	<div
		class="relative flex items-baseline gap-1.5 px-5 py-3.5 max-[350px]:px-4 md:px-7 md:py-4 [@media(max-height:720px)]:px-4 [@media(max-height:720px)]:py-3"
	>
		<span
			class="font-display text-[17px] leading-none font-extrabold tracking-[0.01em] text-[#f2fff9] tabular-nums max-[350px]:text-[15px] md:text-[20px] [@media(max-height:720px)]:text-[15px]"
		>
			{formatTokenAmount(balance, decimals)}
		</span>
		<span
			class="font-display text-[10px] leading-none font-bold tracking-[0.14em] md:text-[11px] [@media(max-height:720px)]:text-[9px] {live
				? 'text-neon/80'
				: 'text-ice/80'}">{symbol}</span
		>
	</div>
</div>
