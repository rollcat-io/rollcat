<script lang="ts">
	import { formatSignedTokenAmount, shortWallet } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';

	const { game } = useGameContext();

	const decimals = $derived(game.config?.tokenDecimals ?? 6);
	const winners = $derived(game.leaderboard.winners.slice(0, 4));
	const losers = $derived(game.leaderboard.losers.slice(0, 4));
</script>

<aside
	class="pointer-events-none absolute top-[calc(78px+env(safe-area-inset-top,0px))] left-4 z-18 w-44 px-2.75 pt-2.5 pb-2.25 [text-shadow:0_1px_5px_rgba(5,3,12,0.95)] max-[760px]:top-[calc(122px+env(safe-area-inset-top,0px))] max-[760px]:left-2.5 max-[760px]:w-36 max-[760px]:px-2.25 max-[760px]:pt-2 max-[760px]:pb-1.75"
	aria-label="Leaderboard"
>
	<div class="mb-2 font-display text-[8px] font-bold tracking-[0.26em] text-muted">LEADERBOARD</div>

	<div>
		<div class="mb-1 text-[8px] font-bold tracking-[0.2em] text-neon/70">WINNERS</div>
		{#if winners.length}
			{#each winners as entry, index (entry.wallet)}
				<div
					class="grid grid-cols-[10px_1fr_auto] items-baseline gap-1.25 text-[9px] leading-[1.7] text-[#c8cbe4] max-[760px]:text-[8px]"
				>
					<span class="text-white/40 tabular-nums">{index + 1}</span>
					<span class="truncate font-display tracking-[0.02em]"
						>{shortWallet(entry.wallet, 3, 3)}</span
					>
					<span class="text-[8.5px] text-neon tabular-nums max-[760px]:text-[7.5px]"
						>{formatSignedTokenAmount(entry.netUnits, decimals, 3)}</span
					>
				</div>
			{/each}
		{:else}
			<div class="pl-0.5 text-[9px] text-white/20">—</div>
		{/if}
	</div>

	<div class="mt-2.5 pt-0.75">
		<div class="mb-1 text-[8px] font-bold tracking-[0.2em] text-hot/70">LOSERS</div>
		{#if losers.length}
			{#each losers as entry, index (entry.wallet)}
				<div
					class="grid grid-cols-[10px_1fr_auto] items-baseline gap-1.25 text-[9px] leading-[1.7] text-[#c8cbe4] max-[760px]:text-[8px]"
				>
					<span class="text-white/40 tabular-nums">{index + 1}</span>
					<span class="truncate font-display tracking-[0.02em]"
						>{shortWallet(entry.wallet, 3, 3)}</span
					>
					<span class="text-[8.5px] text-hot tabular-nums max-[760px]:text-[7.5px]"
						>{formatSignedTokenAmount(entry.netUnits, decimals, 3)}</span
					>
				</div>
			{/each}
		{:else}
			<div class="pl-0.5 text-[9px] text-white/20">—</div>
		{/if}
	</div>
</aside>
