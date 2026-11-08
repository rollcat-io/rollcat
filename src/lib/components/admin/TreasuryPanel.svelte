<script lang="ts">
	import { formatTokenAmount } from '#lib/game/economics';
	import type { TreasuryStatus } from '#lib/server/treasury';
	import { CARD, netClass } from './admin-styles';

	let {
		treasury,
		tokenDecimals,
		tokenSymbol,
		toggling,
		toggleError,
		ontoggle
	}: {
		treasury: TreasuryStatus;
		tokenDecimals: number;
		tokenSymbol: string;
		toggling: boolean;
		toggleError: string | null;
		ontoggle: () => void;
	} = $props();

	const format = (units: number) => formatTokenAmount(units, tokenDecimals);
</script>

<section class="grid grid-cols-[1fr_1.35fr] gap-3.5 max-[900px]:grid-cols-1">
	<div
		class="{CARD} flex flex-col gap-2.5 p-5 {treasury.playEnabled
			? 'border-neon/22'
			: 'border-warn/28'}"
	>
		<div
			class="flex items-center gap-2 font-display text-[11px] font-bold tracking-[0.12em] {treasury.playEnabled
				? 'text-neon'
				: 'text-warn'}"
		>
			<span class="size-1.75 rounded-full bg-current shadow-[0_0_12px_currentColor]"></span>
			<span>{treasury.playEnabled ? 'LIVE PLAY ENABLED' : 'LIVE PLAY DISABLED'}</span>
		</div>
		<div class="min-h-4 text-[10px] text-muted">
			{#if treasury.paused}
				Paused by admin
			{:else if treasury.reason === 'treasury_low'}
				Treasury cannot cover current liabilities
			{:else if treasury.reason === 'treasury_unconfigured'}
				No treasury wallet or RINU mint configured
			{:else if treasury.reason === 'rpc_unavailable'}
				Solana RPC is unreachable
			{:else}
				Payouts are fully covered
			{/if}
		</div>
		<button
			type="button"
			class="mt-1.5 cursor-pointer self-start rounded-lg border border-white/14 bg-white/3 px-3 py-2.25 text-[8px] tracking-[0.15em] text-muted-strong hover:enabled:border-white/30 hover:enabled:text-white disabled:cursor-wait disabled:opacity-55"
			onclick={ontoggle}
			disabled={toggling}
		>
			{toggling ? 'SAVING…' : treasury.paused ? 'RESUME LIVE PLAY' : 'PAUSE LIVE PLAY'}
		</button>
		{#if toggleError}<div class="text-[9px] text-hot">{toggleError}</div>{/if}
	</div>

	<div class="{CARD} border-white/7 px-5 py-4.5">
		<div class="text-[8px] tracking-[0.22em] text-muted">TREASURY</div>
		<div
			class="mt-1 font-display text-[clamp(24px,4vw,36px)] font-bold text-[#f3f8ff] tabular-nums"
		>
			{format(treasury.balanceUnits ?? 0)}
			{tokenSymbol}
		</div>
		<div class="mt-0.75 font-mono text-[9px] wrap-anywhere text-muted">
			{treasury.address ?? 'NOT CONFIGURED'}
		</div>
		<div class="mt-3.5 grid grid-cols-4 gap-2 max-[900px]:grid-cols-2">
			<div class="flex flex-col gap-0.75">
				<span class="text-[7.5px] tracking-[0.14em] text-muted">LIABILITIES</span>
				<b class="font-display text-xs font-semibold text-[#dfe4ff] tabular-nums"
					>{format(treasury.liabilitiesUnits)}</b
				>
			</div>
			<div class="flex flex-col gap-0.75">
				<span class="text-[7.5px] tracking-[0.14em] text-muted">PENDING PAYOUTS</span>
				<b class="font-display text-xs font-semibold text-[#dfe4ff] tabular-nums"
					>{format(treasury.pendingPotentialUnits)}</b
				>
			</div>
			<div class="flex flex-col gap-0.75">
				<span class="text-[7.5px] tracking-[0.14em] text-muted">BUFFER</span>
				<b class="font-display text-xs font-semibold text-[#dfe4ff] tabular-nums"
					>{format(treasury.bufferUnits)}</b
				>
			</div>
			<div class="flex flex-col gap-0.75">
				<span class="text-[7.5px] tracking-[0.14em] text-muted">SURPLUS</span>
				<b
					class="font-display text-xs font-semibold tabular-nums {netClass(
						treasury.surplusUnits ?? 0
					)}"
				>
					{treasury.surplusUnits === null ? '—' : format(treasury.surplusUnits)}
				</b>
			</div>
		</div>
		<div
			class="mt-3 flex justify-between border-t border-white/6 pt-2.5 text-[8px] tracking-[0.14em] text-muted"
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
