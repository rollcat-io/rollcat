<script lang="ts">
	import { formatTokenAmount, parseTokenAmount } from '#lib/game/economics';
	import SolanaMark from '../SolanaMark.svelte';

	let {
		balance,
		catBalance,
		referralSol,
		referralCat,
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
		catBalance: number;
		referralSol: number;
		referralCat: number;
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

	const parsed = $derived(parseTokenAmount(amount, decimals));
	const receiveUnits = $derived(Math.max(0, (parsed ?? 0) - withdrawFee));
	const showFee = $derived(withdrawFee > 0);
	const belowFee = $derived(parsed !== null && withdrawFee > 0 && parsed <= withdrawFee);
	const hasCatReferral = $derived(referralCat > 0);
</script>

<div class="mb-4 flex flex-col gap-2 rounded-lg border border-white/8 bg-white/2 px-3 py-2.5">
	<div class="flex items-center justify-between text-[9.5px] tracking-[0.16em] text-muted">
		<span>AVAILABLE SOL</span>
		<span class="font-display text-[15px] font-bold tracking-[0.04em] text-[#f1f5ff]">
			{formatTokenAmount(balance, decimals)}
			<SolanaMark size={13} />
		</span>
	</div>
	<div class="flex items-center justify-between text-[9.5px] tracking-[0.16em] text-muted">
		<span>CATSOL</span>
		<span class="font-display text-[12px] tracking-[0.04em] text-[#d9c8ff]">
			{formatTokenAmount(catBalance, decimals)}
		</span>
	</div>
	<div class="flex items-center justify-between text-[9.5px] tracking-[0.16em] text-muted">
		<span>REFERRAL EARNED</span>
		<span class="font-display text-[12px] tracking-[0.04em] text-neon">
			{formatTokenAmount(referralSol, decimals)}
			<SolanaMark size={11} />
			{#if hasCatReferral}
				<span class="text-[9px] text-muted">+ {formatTokenAmount(referralCat, decimals)} CAT</span>
			{/if}
		</span>
	</div>
</div>

<label
	class="mb-4 flex items-center gap-2 rounded-lg border border-white/10 bg-white/2 px-3 py-2.5 text-[9.5px] tracking-[0.18em] text-muted"
>
	<span>AMOUNT</span>
	<input
		class="min-w-0 flex-1 border-0 bg-transparent text-right font-display text-base text-[#f1f4ff] outline-none placeholder:text-muted/60"
		bind:value={amount}
		inputmode="decimal"
		autocomplete="off"
		placeholder="0.00"
	/>
	<button
		type="button"
		class="flex-none cursor-pointer rounded-md border border-violet/35 bg-violet/10 px-2 py-1 text-[8px] tracking-[0.14em] text-[#d9c8ff]"
		onclick={onmax}>MAX</button
	>
	<SolanaMark size={13} />
</label>

<label class="mb-4 flex flex-col gap-1.5 text-[9.5px] tracking-[0.18em] text-muted">
	<span>DESTINATION</span>
	<input
		class="w-full rounded-lg border border-white/10 bg-white/2 px-3 py-3 font-mono text-[12px] text-[#f1f4ff] outline-none focus:border-ice/40"
		bind:value={destination}
		autocomplete="off"
		spellcheck="false"
	/>
</label>

{#if showFee}
	<div class="mb-4 flex flex-col gap-2 rounded-lg border border-white/8 bg-white/2 px-3 py-2.5">
		<div class="flex items-center justify-between text-[9.5px] tracking-[0.16em] text-muted">
			<span>FEE</span>
			<span class="text-[#f1f4ff]">
				{formatTokenAmount(withdrawFee, decimals, decimals)}
				<SolanaMark size={11} />
			</span>
		</div>
		{#if (parsed ?? 0) > 0}
			<div class="flex items-center justify-between text-[9.5px] tracking-[0.16em] text-muted">
				<span>YOU RECEIVE</span>
				<span class="font-display text-[12px] tracking-[0.04em] text-neon">
					{formatTokenAmount(receiveUnits, decimals, decimals)}
					<SolanaMark size={11} />
				</span>
			</div>
		{/if}
	</div>
{/if}

<p
	class="mt-1 mb-4 text-[9.5px] tracking-[0.18em] transition-colors {belowFee
		? 'text-warn'
		: 'text-muted'}"
>
	MINIMUM {formatTokenAmount(minWithdrawAmount, decimals)} SOL
</p>

{#if error}
	<div
		class="mb-4 rounded-lg border border-hot/30 bg-hot/10 px-3 py-2.5 text-[10.5px] leading-[1.45] text-[#ffd4e6]"
		role="alert"
	>
		{error}
	</div>
{/if}

<button
	type="button"
	class="w-full cursor-pointer rounded-[10px] border border-hot/45 bg-hot/10 px-3 py-4 text-[12px] font-bold tracking-[0.16em] text-[#ffd2e6] transition-[background] hover:enabled:bg-hot/15 disabled:cursor-wait disabled:opacity-45"
	onclick={onsubmit}
	disabled={busy || balance <= 0 || belowFee}
>
	{busy ? 'SENDING…' : 'WITHDRAW'}
</button>
