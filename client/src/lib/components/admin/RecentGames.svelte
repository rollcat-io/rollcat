<script lang="ts">
	import { formatTokenAmount, formatUtcTime, shortWallet } from '#lib/game/economics';
	import type { AdminGameRow } from '#lib/game/types';
	import SolanaMark from '../SolanaMark.svelte';
	import { CARD, CELL, HEAD_CELL, MONO, TABLE, statusClass } from './admin-styles';

	let {
		games,
		durationSeconds,
		stakeAmount,
		decimals
	}: {
		games: AdminGameRow[];
		durationSeconds: number;
		stakeAmount: number;
		decimals: number;
	} = $props();

	const format = (units: number) => formatTokenAmount(units, decimals);
</script>

<section class="{CARD} mt-3.5 overflow-hidden border-white/7">
	<div class="flex items-baseline justify-between gap-2.5 border-b border-white/6 px-3.75 py-3.25">
		<h2 class="m-0 font-display text-[10px] font-bold tracking-[0.2em] text-[#dfe3ff]">
			RECENT ROUNDS
		</h2>
		<span class="text-[8px] text-muted"
			>{durationSeconds}s · {format(stakeAmount)} <SolanaMark size={10} /></span
		>
	</div>
	<div class="overflow-x-auto">
		<table class={TABLE}>
			<thead>
				<tr>
					<th class={HEAD_CELL}>TIME</th>
					<th class={HEAD_CELL}>WALLET</th>
					<th class={HEAD_CELL}>SIDE</th>
					<th class={HEAD_CELL}>START</th>
					<th class={HEAD_CELL}>END</th>
					<th class={HEAD_CELL}>STAKE</th>
					<th class={HEAD_CELL}>RESULT</th>
					<th class={HEAD_CELL}>PAYOUT</th>
				</tr>
			</thead>
			<tbody class="text-[#b9bed9] [&>tr:last-child>td]:border-b-0">
				{#each games as row (row.id)}
					<tr>
						<td class="{CELL} {MONO}">{formatUtcTime(row.createdAt)}</td>
						<td class="{CELL} {MONO}">{shortWallet(row.wallet)}</td>
						<td class="{CELL} {row.direction === 'up' ? 'text-neon' : 'text-hot'}">
							{row.direction.toUpperCase()}
						</td>
						<td class="{CELL} {MONO}">{row.startPrice?.toFixed(2) ?? '—'}</td>
						<td class="{CELL} {MONO}">{row.endPrice?.toFixed(2) ?? '—'}</td>
						<td class="{CELL} {MONO}">{format(row.stakeUnits)}</td>
						<td class="{CELL} {statusClass(row.status)}">{row.status.toUpperCase()}</td>
						<td class="{CELL} {MONO}">{format(row.payoutUnits)}</td>
					</tr>
				{:else}
					<tr><td colspan="8" class="p-5 text-center text-muted">No rounds yet</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>
