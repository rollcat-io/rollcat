<script lang="ts">
	import { formatTokenAmount } from '#lib/game/economics';
	import type { AdminTotals } from '#lib/game/types';
	import { CARD, netClass } from './admin-styles';

	let { totals, houseNet, decimals }: { totals: AdminTotals; houseNet: number; decimals: number } =
		$props();

	const format = (units: number) => formatTokenAmount(units, decimals);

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
			hint: 'rounds + fees − referrals',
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
			hint: `${totals.pendingWithdrawals} pending · ${format(totals.withdrawalFeesUnits)} fees`,
			tone: ''
		},
		{
			label: 'LEDGER DELTA',
			value: `${format(totals.solLedgerDeltaUnits)} / ${format(totals.catLedgerDeltaUnits)}`,
			hint: 'SOL / CAT — both should be 0',
			tone:
				totals.solLedgerDeltaUnits === 0 && totals.catLedgerDeltaUnits === 0
					? 'text-neon'
					: 'text-hot'
		}
	]);
</script>

<section class="mt-3.5 grid grid-cols-4 gap-3 max-[900px]:grid-cols-2">
	{#each cards as card (card.label)}
		<div class="{CARD} flex flex-col gap-1.5 border-white/7 p-4.5">
			<span class="text-[12px] font-semibold tracking-[0.08em] text-muted-strong">{card.label}</span
			>
			<b
				class="text-[clamp(21px,2.4vw,28px)] font-semibold wrap-anywhere text-[#eef1ff] tabular-nums {card.tone}"
				>{card.value}</b
			>
			{#if card.hint}<i class="text-[12px] text-muted-strong not-italic">{card.hint}</i>{/if}
		</div>
	{/each}
</section>
