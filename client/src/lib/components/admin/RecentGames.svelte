<script lang="ts">
	import { formatTokenAmount, formatUtcTime, shortWallet } from '#lib/game/economics';
	import type { AdminGameRow } from '#lib/game/types';
	import SolanaMark from '../SolanaMark.svelte';
	import { CARD, CELL, HEAD_CELL, MONO, NUM, TABLE, statusClass } from './admin-styles';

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
	<div class="flex items-baseline justify-between gap-3 border-b border-white/6 px-4.5 py-4">
		<h2 class="m-0 text-[14px] font-bold tracking-[0.1em] text-[#eef1ff]">RECENT ROUNDS</h2>
		<span class="text-[12px] text-muted-strong"
			>{durationSeconds}s · {format(stakeAmount)} <SolanaMark size={12} /></span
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
			<tbody class="text-[#c9cde4] [&>tr:last-child>td]:border-b-0">
				{#each games as row (row.id)}
					<tr>
						<td class="{CELL} {MONO}">{formatUtcTime(row.createdAt)}</td>
						<td class="{CELL} {MONO}">{row.wallet ? shortWallet(row.wallet) : 'GUEST'}</td>
						<td class="{CELL} font-semibold {row.direction === 'up' ? 'text-neon' : 'text-hot'}">
							{row.direction.toUpperCase()}
						</td>
						<td class="{CELL} {NUM}">{row.startPrice?.toFixed(2) ?? '—'}</td>
						<td class="{CELL} {NUM}">{row.endPrice?.toFixed(2) ?? '—'}</td>
						<td class="{CELL} {NUM}">{format(row.stakeUnits)}</td>
						<td class="{CELL} font-semibold {statusClass(row.status)}"
							>{row.status.toUpperCase()}</td
						>
						<td class="{CELL} {NUM}">{format(row.payoutUnits)}</td>
					</tr>
				{:else}
					<tr>
						<td colspan="8" class="p-6 text-center text-muted-strong">No rounds yet</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>
