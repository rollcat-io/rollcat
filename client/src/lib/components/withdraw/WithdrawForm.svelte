<script lang="ts">
	import { formatTokenAmount, parseTokenAmount } from '#lib/game/economics';
	import SolanaMark from '../SolanaMark.svelte';

	let {
		balance,
		decimals,
		minWithdrawAmount,
		withdrawFee,
		amount = $bindable(),
		destination = $bindable(),
		busy,
		error,
		onmax,
		onsubmit
	}: {
		balance: number;
		decimals: number;
		minWithdrawAmount: number;
		withdrawFee: number;
		amount: string;
		destination: string;
		busy: boolean;
		error: string | null;
		onmax: () => void;
		onsubmit: () => void;
	} = $props();

	const parsed = $derived(parseTokenAmount(amount, decimals) ?? 0);
	const receiveUnits = $derived(Math.max(0, parsed - withdrawFee));
	const showFee = $derived(withdrawFee > 0);
</script>

<div class="mb-4 flex items-baseline justify-between text-[8px] tracking-[0.2em] text-muted">
	<span>AVAILABLE</span>
	<span class="font-display text-[15px] font-bold tracking-[0.04em] text-[#f1f5ff]"
		>{formatTokenAmount(balance, decimals)} <SolanaMark size={14} /></span
	>
</div>

<label class="mb-3 flex flex-col gap-1.5 text-[8px] tracking-[0.2em] text-muted">
	<span>AMOUNT</span>
	<div class="flex gap-1.75">
		<input
			class="w-full rounded-lg border border-white/10 bg-white/2.5 p-2.5 font-display text-xs tracking-[0.02em] text-[#f1f4ff] outline-none focus:border-ice/40"
			bind:value={amount}
			inputmode="decimal"
			autocomplete="off"
			placeholder="0.00"
		/>
		<button
			type="button"
			class="flex-none cursor-pointer rounded-lg border border-violet/35 bg-violet/10 px-3 text-[8px] tracking-[0.14em] text-[#d9c8ff]"
			onclick={onmax}>MAX</button
		>
	</div>
</label>

<label class="mb-3 flex flex-col gap-1.5 text-[8px] tracking-[0.2em] text-muted">
	<span>DESTINATION</span>
	<input
		class="w-full rounded-lg border border-white/10 bg-white/2.5 p-2.5 font-display text-xs tracking-[0.02em] text-[#f1f4ff] outline-none focus:border-ice/40"
		bind:value={destination}
		autocomplete="off"
		spellcheck="false"
	/>
</label>

{#if showFee}
	<div class="mb-3 flex flex-col gap-1.5 rounded-lg border border-white/8 bg-white/2 px-2.5 py-2">
		<div class="flex items-center justify-between text-[8px] tracking-[0.16em] text-muted">
			<span>FEE</span>
			<span class="text-[#f1f4ff]">
				{formatTokenAmount(withdrawFee, decimals, decimals)}
				<SolanaMark size={11} />
			</span>
		</div>
		{#if parsed > 0}
			<div class="flex items-center justify-between text-[8px] tracking-[0.16em] text-muted">
				<span>YOU RECEIVE</span>
				<span class="font-display text-[11px] tracking-[0.04em] text-neon">
					{formatTokenAmount(receiveUnits, decimals, decimals)}
					<SolanaMark size={11} />
				</span>
			</div>
		{/if}
	</div>
{/if}

<p class="mt-1 mb-3.5 text-[9px] leading-normal text-muted">
	Withdrawals are sent on-chain from the house wallet.
	{#if withdrawFee > 0}
		A fixed {formatTokenAmount(withdrawFee, decimals, decimals)} SOL fee covers the network cost, so the
		amount received is slightly lower.
	{/if}
	Minimum
	{formatTokenAmount(minWithdrawAmount, decimals)} SOL.
</p>

{#if error}
	<div
		class="mb-3 rounded-lg border border-hot/30 bg-hot/10 px-2.5 py-2.25 text-[9.5px] leading-[1.45] text-[#ffd4e6]"
		role="alert"
	>
		{error}
	</div>
{/if}

<button
	type="button"
	class="w-full cursor-pointer rounded-[9px] border border-hot/42 bg-hot/10 p-3 text-[9px] font-bold tracking-[0.18em] text-[#ffd2e6] hover:enabled:bg-hot/15 disabled:cursor-wait disabled:opacity-45"
	onclick={onsubmit}
	disabled={busy || balance <= 0}
>
	{busy ? 'SENDING…' : 'WITHDRAW'}
</button>
