<script lang="ts">
	import { formatTokenAmount } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import SolanaMark from '../SolanaMark.svelte';

	let {
		balance,
		decimals,
		live = false
	}: { balance: number; decimals: number; live?: boolean } = $props();

	const { game } = useGameContext();

	const label = $derived(live ? 'SOL balance' : 'Demo SOL balance');
</script>

{#snippet orb()}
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
		class="relative flex items-center gap-2 px-5 py-3.5 max-[350px]:px-4 md:px-7 md:py-4 [@media(max-height:720px)]:px-4 [@media(max-height:720px)]:py-3"
	>
		<SolanaMark size={20} />
		<span
			class="font-display text-[17px] leading-none font-extrabold tracking-[0.01em] text-[#f2fff9] tabular-nums max-[350px]:text-[15px] md:text-[20px] [@media(max-height:720px)]:text-[15px]"
		>
			{formatTokenAmount(balance, decimals)}
		</span>
	</div>
{/snippet}

<div class="relative inline-flex motion-safe:animate-bubble-in">
	{#if live}
		<button
			type="button"
			class="pointer-events-auto relative inline-flex cursor-pointer overflow-visible rounded-full border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neon/70"
			aria-label={`${label}: ${formatTokenAmount(balance, decimals)}. Deposit or withdraw.`}
			aria-haspopup="dialog"
			title={label}
			onclick={() => game.openFunding()}
		>
			{@render orb()}
		</button>
	{:else}
		<div role="status" aria-live="polite" title={label}>
			<span class="sr-only">{label} </span>
			{@render orb()}
		</div>
	{/if}
</div>
