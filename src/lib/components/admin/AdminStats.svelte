<script lang="ts">
	import { formatSol } from '#lib/game/economics';
	import type { AdminTotals } from '#lib/server/db';
	import { CARD, netClass } from './admin-styles';

	let { totals, houseNet }: { totals: AdminTotals; houseNet: number } = $props();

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
			value: formatSol(totals.totalStakeLamports),
			hint: '',
			tone: ''
		},
		{ label: 'FEES', value: formatSol(totals.totalFeeLamports), hint: '', tone: '' },
		{ label: 'PAYOUTS', value: formatSol(totals.totalPayoutLamports), hint: '', tone: '' },
		{
			label: 'HOUSE NET',
			value: formatSol(houseNet),
			hint: 'settled rounds',
			tone: netClass(houseNet)
		},
		{
			label: 'DEPOSITS',
			value: formatSol(totals.depositsLamports),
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
