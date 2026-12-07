<script lang="ts">
	import { formatTokenAmount } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import SolanaMark from '../SolanaMark.svelte';

	let {
		balance,
		decimals,
		live = false,
		message = null,
		hint = null,
		onactivate = null
	}: {
		balance: number;
		decimals: number;
		live?: boolean;
		/** Short prompt shown instead of the balance. */
		message?: string | null;
		/** Small prompt shown underneath the balance. */
		hint?: string | null;
		/** Turns the bubble into a button that runs this action. */
		onactivate?: (() => void) | null;
	} = $props();

	const { game } = useGameContext();

	const displayBalance = $derived(formatTokenAmount(balance, decimals));
	const label = $derived(
		message ?? (hint ? `${hint}. Deposit SOL` : live ? 'Total balance' : 'Demo SOL balance')
	);
	const actionLabel = $derived(hint ? `${hint}. Balance ${displayBalance}. Deposit SOL` : label);
</script>

{#snippet orb()}
	<span class="relative block">
		<span class="relative block origin-[12%_100%] motion-safe:group-hover:animate-bubble-thought">
			<div
				class="pointer-events-none absolute inset-0 rounded-[50%] border bg-[#080514]/88 backdrop-blur-[6px] {live
					? 'border-neon/35 shadow-[0_6px_20px_rgba(0,0,0,0.45),0_0_18px_rgba(61,255,192,0.16)]'
					: 'border-ice/35 shadow-[0_6px_20px_rgba(0,0,0,0.45),0_0_18px_rgba(34,232,255,0.14)]'}"
			></div>

			<div
				class="relative flex items-center gap-2 px-5 py-3.5 max-[350px]:px-4 md:px-7 md:py-4 [@media(max-height:720px)]:px-4 [@media(max-height:720px)]:py-3"
			>
				{#if message}
					<span
						class="font-display text-[17px] leading-[20px] font-extrabold tracking-[0.01em] whitespace-nowrap text-[#f2fff9] max-[350px]:text-[15px] md:text-[20px] [@media(max-height:720px)]:text-[15px]"
					>
						{message}
					</span>
				{:else if hint}
					<SolanaMark size={20} />
					<span class="flex flex-col items-start gap-0.75">
						<span
							class="font-display text-[17px] leading-none font-extrabold tracking-[0.01em] text-[#f2fff9] tabular-nums max-[350px]:text-[15px] md:text-[20px] [@media(max-height:720px)]:text-[15px]"
						>
							{displayBalance}
						</span>
						<span
							class="font-display text-[9px] leading-none font-bold tracking-[0.06em] whitespace-nowrap text-hot max-[350px]:text-[8px]"
						>
							{hint}
						</span>
					</span>
				{:else}
					<SolanaMark size={20} />
					<span
						class="font-display text-[17px] leading-none font-extrabold tracking-[0.01em] text-[#f2fff9] tabular-nums max-[350px]:text-[15px] md:text-[20px] [@media(max-height:720px)]:text-[15px]"
					>
						{displayBalance}
					</span>
				{/if}
			</div>
		</span>

		<span
			class="pointer-events-none absolute bottom-0 left-0 motion-safe:group-hover:animate-bubble-tail-sway"
			aria-hidden="true"
		>
			<span
				class="absolute -bottom-1.5 -left-0.5 size-3 rounded-full border bg-[#080514] {live
					? 'border-neon/35'
					: 'border-ice/35'}"
			></span>
			<span
				class="absolute -bottom-4 -left-2 size-2 rounded-full border bg-[#080514] {live
					? 'border-neon/35'
					: 'border-ice/35'}"
			></span>
			<span
				class="absolute -bottom-7 -left-4 size-1.5 rounded-full border bg-[#080514] opacity-0 motion-safe:group-hover:animate-bubble-tail-new {live
					? 'border-neon/35'
					: 'border-ice/35'}"
			></span>
		</span>
	</span>
{/snippet}

<div class="group pointer-events-auto relative inline-flex motion-safe:animate-bubble-in">
	{#if onactivate}
		<button
			type="button"
			class="pointer-events-auto relative inline-flex cursor-pointer overflow-visible rounded-full border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neon/70"
			aria-label={actionLabel}
			aria-haspopup="dialog"
			title={label}
			onclick={onactivate}
		>
			{@render orb()}
		</button>
	{:else if live}
		<button
			type="button"
			class="pointer-events-auto relative inline-flex cursor-pointer overflow-visible rounded-full border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neon/70"
			aria-label={`${label}: ${displayBalance}. Deposit or withdraw.`}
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
