<script lang="ts">
	import { formatSignedSol, shortWallet } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';

	const { game } = useGameContext();

	const winners = $derived(game.leaderboard.winners.slice(0, 4));
	const losers = $derived(game.leaderboard.losers.slice(0, 4));
</script>

<aside
	class="pointer-events-none absolute top-[calc(78px_+_env(safe-area-inset-top,0px))] left-4 z-[18] w-44 rounded-xl border border-white/[0.07] bg-[linear-gradient(160deg,rgba(9,6,22,0.72),rgba(5,3,12,0.5))] px-[11px] pt-2.5 pb-[9px] shadow-[inset_0_0_30px_rgba(34,232,255,0.03)] backdrop-blur-[8px] max-[760px]:top-[calc(122px_+_env(safe-area-inset-top,0px))] max-[760px]:left-2.5 max-[760px]:w-36 max-[760px]:px-[9px] max-[760px]:pt-2 max-[760px]:pb-[7px]"
	aria-label="Leaderboard"
>
	<div class="mb-2 font-display text-[8px] font-bold tracking-[0.26em] text-muted">LEADERBOARD</div>

	<div>
		<div class="mb-1 text-[8px] font-bold tracking-[0.2em] text-neon/70">WINNERS</div>
		{#if winners.length}
			{#each winners as entry, index (entry.wallet)}
				<div
					class="grid grid-cols-[10px_1fr_auto] items-baseline gap-[5px] text-[9px] leading-[1.7] text-[#c8cbe4] max-[760px]:text-[8px]"
				>
					<span class="text-white/25 tabular-nums">{index + 1}</span>
					<span class="truncate font-display tracking-[0.02em]"
						>{shortWallet(entry.wallet, 3, 3)}</span
					>
					<span class="text-[8.5px] text-neon tabular-nums max-[760px]:text-[7.5px]"
						>{formatSignedSol(entry.netLamports, 3)}</span
					>
				</div>
			{/each}
		{:else}
			<div class="pl-0.5 text-[9px] text-white/20">—</div>
		{/if}
	</div>

	<div class="mt-2 border-t border-white/[0.06] pt-[7px]">
		<div class="mb-1 text-[8px] font-bold tracking-[0.2em] text-hot/70">LOSERS</div>
		{#if losers.length}
			{#each losers as entry, index (entry.wallet)}
				<div
					class="grid grid-cols-[10px_1fr_auto] items-baseline gap-[5px] text-[9px] leading-[1.7] text-[#c8cbe4] max-[760px]:text-[8px]"
				>
					<span class="text-white/25 tabular-nums">{index + 1}</span>
					<span class="truncate font-display tracking-[0.02em]"
						>{shortWallet(entry.wallet, 3, 3)}</span
					>
					<span class="text-[8.5px] text-hot tabular-nums max-[760px]:text-[7.5px]"
						>{formatSignedSol(entry.netLamports, 3)}</span
					>
				</div>
			{/each}
		{:else}
			<div class="pl-0.5 text-[9px] text-white/20">—</div>
		{/if}
	</div>
</aside>
