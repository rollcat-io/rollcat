<script lang="ts">
	import { formatTokenAmount, formatUtcTime, shortWallet } from '#lib/game/economics';
	import type { AdminDepositRow, AdminWithdrawalRow } from '#lib/server/db';
	import { CARD, CELL, HEAD_CELL, MONO, TABLE, withdrawalStatusClass } from './admin-styles';

	let {
		deposits,
		withdrawals,
		tokenDecimals
	}: {
		deposits: AdminDepositRow[];
		withdrawals: AdminWithdrawalRow[];
		tokenDecimals: number;
	} = $props();

	const format = (units: number) => formatTokenAmount(units, tokenDecimals);
</script>

<div class="grid grid-cols-2 gap-3.5 max-[900px]:grid-cols-1">
	<section class="{CARD} mt-3.5 min-w-0 overflow-hidden border-white/7">
		<div class="border-b border-white/6 px-3.75 py-3.25">
			<h2 class="m-0 font-display text-[10px] font-bold tracking-[0.2em] text-[#dfe3ff]">
				DEPOSITS
			</h2>
		</div>
		<div class="overflow-x-auto">
			<table class={TABLE}>
				<thead>
					<tr>
						<th class={HEAD_CELL}>TIME</th>
						<th class={HEAD_CELL}>WALLET</th>
						<th class={HEAD_CELL}>AMOUNT</th>
						<th class={HEAD_CELL}>SIGNATURE</th>
					</tr>
				</thead>
				<tbody class="text-[#b9bed9] [&>tr:last-child>td]:border-b-0">
					{#each deposits as row (row.signature)}
						<tr>
							<td class="{CELL} {MONO}">{formatUtcTime(row.created_at)}</td>
							<td class="{CELL} {MONO}">{shortWallet(row.wallet)}</td>
							<td class="{CELL} {MONO} text-neon">{format(row.amount_units)}</td>
							<td class="{CELL} {MONO}">{shortWallet(row.signature, 5, 5)}</td>
						</tr>
					{:else}
						<tr><td colspan="4" class="p-5 text-center text-muted">No deposits yet</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<section class="{CARD} mt-3.5 min-w-0 overflow-hidden border-white/7">
		<div class="border-b border-white/6 px-3.75 py-3.25">
			<h2 class="m-0 font-display text-[10px] font-bold tracking-[0.2em] text-[#dfe3ff]">
				WITHDRAWALS
			</h2>
		</div>
		<div class="overflow-x-auto">
			<table class={TABLE}>
				<thead>
					<tr>
						<th class={HEAD_CELL}>TIME</th>
						<th class={HEAD_CELL}>WALLET</th>
						<th class={HEAD_CELL}>AMOUNT</th>
						<th class={HEAD_CELL}>STATUS</th>
					</tr>
				</thead>
				<tbody class="text-[#b9bed9] [&>tr:last-child>td]:border-b-0">
					{#each withdrawals as row (row.id)}
						<tr>
							<td class="{CELL} {MONO}">{formatUtcTime(row.created_at)}</td>
							<td class="{CELL} {MONO}">{shortWallet(row.wallet)}</td>
							<td class="{CELL} {MONO}">{format(row.amount_units)}</td>
							<td class="{CELL} {withdrawalStatusClass(row.status)}">
								{row.status.toUpperCase()}
							</td>
						</tr>
					{:else}
						<tr><td colspan="4" class="p-5 text-center text-muted">No withdrawals yet</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>
</div>
