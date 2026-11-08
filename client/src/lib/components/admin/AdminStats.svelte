<script lang="ts">
	import { formatTokenAmount } from '#lib/game/economics';
	import type { AdminTotals } from '#lib/game/types';
	import { CARD, netClass } from './admin-styles';

	let {
		totals,
		houseNet,
		tokenDecimals
	}: { totals: AdminTotals; houseNet: number; tokenDecimals: number } = $props();

	const format = (units: number) => formatTokenAmount(units, tokenDecimals);

	const cards = $derived([
		{ label: 'PLAYERS', value: String(totals.users), hint: '', tone: '' },
		{
			label: 'ROUNDS',
			value: String(totals.games),
			hint: `${totals.pendingGames} pending`,
			tone: ''
		},
		{
			label: 'WAGERED',
			value: format(totals.totalStakeUnits),
			hint: '',
			tone: ''
		},
		{ label: 'PAYOUTS', value: format(totals.totalPayoutUnits), hint: '', tone: '' },
		{
			label: 'HOUSE NET',
			value: format(houseNet),
			hint: 'settled rounds',
			tone: netClass(houseNet)
		},
		{
			label: 'DEPOSITS',
			value: format(totals.depositsUnits),
			hint: `${totals.depositsCount} tx`,
			tone: ''
		},
		{
			label: 'WITHDRAWALS',
			value: String(totals.withdrawalsCount),
			hint: `${totals.pendingWithdrawals} pending`,
			tone: ''
		}
	]);
</script>

<section class="mt-3.5 grid grid-cols-4 gap-2.5 max-[900px]:grid-cols-2">
	{#each cards as card (card.label)}
		<div class="{CARD} flex flex-col gap-1 border-white/7 p-3.5">
			<span class="text-[7.5px] tracking-[0.2em] text-muted">{card.label}</span>
			<b class="font-display text-[19px] font-semibold text-[#eef1ff] tabular-nums {card.tone}"
				>{card.value}</b
			>
			{#if card.hint}<i class="text-[8px] text-muted not-italic">{card.hint}</i>{/if}
		</div>
	{/each}
</section>
