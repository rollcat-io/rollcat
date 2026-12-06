<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { RECONCILE_WITHDRAWAL_MUTATION } from '#lib/api/documents';
	import { gql } from '#lib/api/graphql';
	import { formatTokenAmount, formatUtcTime, shortWallet } from '#lib/game/economics';
	import type { AdminDepositRow, AdminWithdrawalRow } from '#lib/game/types';
	import { CARD, CELL, HEAD_CELL, MONO, NUM, TABLE, withdrawalStatusClass } from './admin-styles';

	let {
		deposits,
		withdrawals,
		decimals
	}: {
		deposits: AdminDepositRow[];
		withdrawals: AdminWithdrawalRow[];
		decimals: number;
	} = $props();

	let reconciling = $state<string | null>(null);
	let reconcileError = $state<string | null>(null);

	const format = (units: number) => formatTokenAmount(units, decimals);

	async function reconcile(id: string): Promise<void> {
		if (reconciling) return;
		reconciling = id;
		reconcileError = null;
		try {
			await gql(RECONCILE_WITHDRAWAL_MUTATION, { id });
			await invalidateAll();
		} catch (error) {
			reconcileError = error instanceof Error ? error.message : 'Could not reconcile withdrawal';
		} finally {
			reconciling = null;
		}
	}
</script>

<div class="grid grid-cols-2 gap-3.5 max-[900px]:grid-cols-1">
	<section class="{CARD} mt-3.5 min-w-0 overflow-hidden border-white/7">
		<div class="border-b border-white/6 px-4.5 py-4">
			<h2 class="m-0 text-[14px] font-bold tracking-[0.1em] text-[#eef1ff]">DEPOSITS</h2>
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
				<tbody class="text-[#c9cde4] [&>tr:last-child>td]:border-b-0">
					{#each deposits as row (row.signature)}
						<tr>
							<td class="{CELL} {MONO}">{formatUtcTime(row.createdAt)}</td>
							<td class="{CELL} {MONO}">{shortWallet(row.wallet)}</td>
							<td class="{CELL} {NUM} font-semibold text-neon">{format(row.amountUnits)}</td>
							<td class="{CELL} {MONO}">{shortWallet(row.signature, 5, 5)}</td>
						</tr>
					{:else}
						<tr>
							<td colspan="4" class="p-6 text-center text-muted-strong">No deposits yet</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>

	<section class="{CARD} mt-3.5 min-w-0 overflow-hidden border-white/7">
		<div class="border-b border-white/6 px-4.5 py-4">
			<h2 class="m-0 text-[14px] font-bold tracking-[0.1em] text-[#eef1ff]">WITHDRAWALS</h2>
		</div>
		<div class="overflow-x-auto">
			<table class={TABLE}>
				<thead>
					<tr>
						<th class={HEAD_CELL}>TIME</th>
						<th class={HEAD_CELL}>WALLET</th>
						<th class={HEAD_CELL}>AMOUNT</th>
						<th class={HEAD_CELL}>STATUS</th>
						<th class={HEAD_CELL}>ACTION</th>
					</tr>
				</thead>
				<tbody class="text-[#c9cde4] [&>tr:last-child>td]:border-b-0">
					{#each withdrawals as row (row.id)}
						<tr>
							<td class="{CELL} {MONO}">{formatUtcTime(row.createdAt)}</td>
							<td class="{CELL} {MONO}">{shortWallet(row.wallet)}</td>
							<td class="{CELL} {NUM}">{format(row.amountUnits)}</td>
							<td class="{CELL} font-semibold {withdrawalStatusClass(row.status)}">
								{row.status.toUpperCase()}
							</td>
							<td class={CELL}>
								{#if row.status === 'pending' || row.status === 'sent'}
									<button
										type="button"
										class="cursor-pointer rounded-md border border-ice/30 bg-ice/8 px-2 py-1 text-[8px] tracking-[0.12em] text-ice disabled:cursor-wait disabled:opacity-40"
										disabled={Boolean(reconciling)}
										onclick={() => void reconcile(row.id)}
									>
										{reconciling === row.id ? 'CHECKING…' : 'RECONCILE'}
									</button>
								{/if}
							</td>
						</tr>
					{:else}
						<tr>
							<td colspan="5" class="p-6 text-center text-muted-strong">No withdrawals yet</td>
						</tr>
					{/each}
				</tbody>
			</table>
			{#if reconcileError}
				<div class="px-4.5 pb-3 text-[9px] leading-[1.4] tracking-[0.1em] text-hot" role="alert">
					{reconcileError}
				</div>
			{/if}
		</div>
	</section>
</div>
