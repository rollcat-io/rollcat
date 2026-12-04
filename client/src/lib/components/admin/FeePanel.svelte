<script lang="ts">
	import { untrack } from 'svelte';
	import { formatTokenAmount } from '#lib/game/economics';
	import { CARD, PRIMARY } from './admin-styles';

	let {
		title = 'WITHDRAWAL FEE',
		note = '',
		buttonLabel = 'UPDATE FEE',
		feeBps,
		minWithdrawFee = null,
		decimals,
		saving,
		error,
		onsave
	}: {
		title?: string;
		note?: string;
		buttonLabel?: string;
		feeBps: number;
		minWithdrawFee?: number | null;
		decimals: number;
		saving: boolean;
		error: string | null;
		onsave: (bps: number) => void;
	} = $props();

	let input = $state(untrack(() => String(feeBps)));
	let localError = $state<string | null>(null);

	const percent = $derived(formatPercent(feeBps));
	const minFee = $derived(
		minWithdrawFee === null ? '' : formatTokenAmount(minWithdrawFee, decimals)
	);

	function formatPercent(bps: number): string {
		const value = bps / 100;
		return Number.isInteger(value)
			? `${value}%`
			: `${value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}%`;
	}

	function submit(): void {
		localError = null;
		const trimmed = input.trim();
		const parsed = Number.parseInt(trimmed, 10);
		if (!/^\d+$/.test(trimmed) || !Number.isFinite(parsed)) {
			localError = 'Enter a whole number of basis points';
			return;
		}
		if (parsed > 10_000) {
			localError = 'Use a value between 0 and 10,000 basis points';
			return;
		}
		onsave(parsed);
	}
</script>

<section class="{CARD} border-white/7 p-5.5">
	<div class="flex flex-wrap items-end justify-between gap-4">
		<div>
			<div class="text-[12px] font-semibold tracking-[0.1em] text-muted-strong">{title}</div>
			<div
				class="mt-1 font-display text-[clamp(24px,3.4vw,34px)] font-bold text-[#f3f8ff] tabular-nums"
			>
				{percent}
			</div>
			<div class="mt-1 text-[12px] text-muted-strong">
				{#if minWithdrawFee !== null}
					{feeBps.toLocaleString()} bps · minimum {minFee} SOL per withdrawal
				{:else}
					{feeBps.toLocaleString()} bps{#if note}
						· {note}{/if}
				{/if}
			</div>
		</div>

		<form
			class="flex flex-wrap items-end gap-2.5"
			onsubmit={(event) => {
				event.preventDefault();
				submit();
			}}
		>
			<label class="flex flex-col gap-1.5">
				<span class="text-[11px] font-semibold tracking-[0.08em] text-muted-strong"
					>BASIS POINTS</span
				>
				<input
					type="text"
					inputmode="numeric"
					pattern="[0-9]*"
					bind:value={input}
					class="w-32 rounded-lg border border-white/12 bg-white/3 px-3 py-2.5 font-mono text-[14px] text-[#eef1ff] tabular-nums outline-none focus:border-ice/40"
				/>
			</label>
			<button
				type="submit"
				class="{PRIMARY} disabled:cursor-wait disabled:opacity-55"
				disabled={saving}
			>
				{saving ? 'SAVING…' : buttonLabel}
			</button>
		</form>
	</div>
	{#if localError || error}
		<div class="mt-3 text-[13px] text-hot">{localError ?? error}</div>
	{/if}
</section>
