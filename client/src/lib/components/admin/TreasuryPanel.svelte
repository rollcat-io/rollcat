<script lang="ts">
	import { formatTokenAmount } from '#lib/game/economics';
	import type { TreasuryStatus } from '#lib/game/types';
	import SolanaMark from '../SolanaMark.svelte';
	import { CARD, netClass } from './admin-styles';

	let {
		treasury,
		decimals,
		toggling,
		toggleError,
		ontoggle
	}: {
		treasury: TreasuryStatus;
		decimals: number;
		toggling: boolean;
		toggleError: string | null;
		ontoggle: () => void;
	} = $props();

	const format = (units: number) => formatTokenAmount(units, decimals);
</script>

<section class="grid grid-cols-[1fr_1.35fr] gap-3.5 max-[900px]:grid-cols-1">
	<div
		class="{CARD} flex flex-col gap-3 p-5.5 {treasury.playEnabled
			? 'border-neon/22'
			: 'border-warn/28'}"
	>
		<div
			class="flex items-center gap-2 text-[13px] font-bold tracking-[0.08em] {treasury.playEnabled
				? 'text-neon'
				: 'text-warn'}"
		>
			<span class="size-2 rounded-full bg-current shadow-[0_0_12px_currentColor]"></span>
			<span>{treasury.playEnabled ? 'LIVE PLAY ENABLED' : 'LIVE PLAY DISABLED'}</span>
		</div>
		<div class="min-h-4 text-[13px] leading-[1.5] text-muted-strong">
			{#if treasury.paused}
				Paused by admin
			{:else if treasury.reason === 'treasury_low'}
				Treasury cannot cover current liabilities
			{:else if treasury.reason === 'treasury_unconfigured'}
				No treasury wallet configured
			{:else if treasury.reason === 'rpc_unavailable'}
				Solana RPC is unreachable
			{:else}
				Payouts are fully covered
			{/if}
		</div>
		<button
			type="button"
			class="mt-1.5 cursor-pointer self-start rounded-lg border border-white/14 bg-white/3 px-4 py-2.5 text-[13px] font-medium tracking-[0.08em] text-muted-strong hover:enabled:border-white/30 hover:enabled:text-white disabled:cursor-wait disabled:opacity-55"
			onclick={ontoggle}
			disabled={toggling}
		>
			{toggling ? 'SAVING…' : treasury.paused ? 'RESUME LIVE PLAY' : 'PAUSE LIVE PLAY'}
		</button>
		{#if toggleError}<div class="text-[13px] text-hot">{toggleError}</div>{/if}
	</div>

	<div class="{CARD} border-white/7 px-5.5 py-5">
		<div class="text-[12px] font-semibold tracking-[0.1em] text-muted-strong">TREASURY</div>
		<div
			class="mt-1 font-display text-[clamp(28px,4vw,40px)] font-bold text-[#f3f8ff] tabular-nums"
		>
			{format(treasury.balanceUnits ?? 0)}
			<SolanaMark size={32} />
		</div>
		<div class="mt-1 font-mono text-[12px] wrap-anywhere text-muted-strong max-sm:text-[11px]">
			{treasury.address ?? 'NOT CONFIGURED'}
		</div>
		<div class="mt-4 grid grid-cols-4 gap-2.5 max-[900px]:grid-cols-2">
			<div class="flex flex-col gap-1">
				<span class="text-[11px] font-semibold tracking-[0.04em] text-muted-strong"
					>LIABILITIES</span
				>
				<b class="text-[15px] font-semibold text-[#dfe4ff] tabular-nums"
					>{format(treasury.liabilitiesUnits)}</b
				>
			</div>
			<div class="flex flex-col gap-1">
				<span class="text-[11px] font-semibold tracking-[0.04em] text-muted-strong"
					>PENDING PAYOUTS</span
				>
				<b class="text-[15px] font-semibold text-[#dfe4ff] tabular-nums"
					>{format(treasury.pendingPotentialUnits)}</b
				>
			</div>
			<div class="flex flex-col gap-1">
				<span class="text-[11px] font-semibold tracking-[0.04em] text-muted-strong">BUFFER</span>
				<b class="text-[15px] font-semibold text-[#dfe4ff] tabular-nums"
					>{format(treasury.bufferUnits)}</b
				>
			</div>
			<div class="flex flex-col gap-1">
				<span class="text-[11px] font-semibold tracking-[0.04em] text-muted-strong">SURPLUS</span>
				<b class="text-[15px] font-semibold tabular-nums {netClass(treasury.surplusUnits ?? 0)}">
					{treasury.surplusUnits === null ? '—' : format(treasury.surplusUnits)}
				</b>
			</div>
		</div>
		<div
			class="mt-3.5 flex justify-between border-t border-white/6 pt-3 text-[12px] tracking-[0.04em] text-muted-strong"
		>
			<span>Signing key</span>
			<b
				class={treasury.keyConfigured
					? treasury.keyMatchesAddress === false
						? 'text-hot'
						: 'text-neon'
					: 'text-hot'}
			>
				{treasury.keyConfigured
					? treasury.keyMatchesAddress === false
						? 'MISMATCH'
						: 'OK'
					: 'MISSING'}
			</b>
		</div>
	</div>
</section>
