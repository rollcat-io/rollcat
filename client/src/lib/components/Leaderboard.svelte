<script lang="ts">
	import { formatSignedTokenAmount } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import Avatar from './Avatar.svelte';
	import RecentRolls from './RecentRolls.svelte';

	const { game } = useGameContext();

	const decimals = $derived(game.config?.decimals ?? 9);
	const winners = $derived(game.leaderboard.winners.slice(0, 4));
	const losers = $derived(game.leaderboard.losers.slice(0, 4));
</script>

<aside
	class="pointer-events-none absolute top-[calc(38px+env(safe-area-inset-top,0px))] bottom-23 left-4 z-[32] flex w-52 flex-col overflow-hidden px-2.75 pt-2.5 pb-2.25 [text-shadow:0_1px_5px_rgba(5,3,12,0.95)] max-[760px]:top-[calc(122px+env(safe-area-inset-top,0px))] max-[760px]:bottom-43 max-[760px]:left-2.5 max-[760px]:w-40 max-[760px]:px-2.25 max-[760px]:pt-2 max-[760px]:pb-1.75 min-[1100px]:bottom-6"
	aria-label="Leaderboard"
>
	<div
		class="pointer-events-none absolute inset-0 -z-10 rounded-2xl bg-[linear-gradient(90deg,rgba(5,3,12,0.66),rgba(5,3,12,0.28)_72%,transparent)]"
	></div>
	<div class="shrink-0">
		<div class="mb-2 font-display text-[8px] font-bold tracking-[0.26em] text-muted">
			LEADERBOARD
		</div>

		<div>
			<div class="mb-1 text-[8px] font-bold tracking-[0.2em] text-neon/70">WINNERS</div>
			{#if winners.length}
				{#each winners as entry, index (entry.wallet)}
					<div
						class="grid grid-cols-[10px_1fr_auto] items-center gap-1.25 text-[9px] leading-[1.7] text-[#c8cbe4] max-[760px]:text-[8px]"
					>
						<span class="text-white/40 tabular-nums">{index + 1}</span>
						<span class="flex min-w-0 items-center gap-1.25">
							<Avatar seed={entry.name} size={15} class="ring-1 ring-white/10" />
							<span class="truncate font-display tracking-[0.02em]">{entry.name}</span>
						</span>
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
						class="grid grid-cols-[10px_1fr_auto] items-center gap-1.25 text-[9px] leading-[1.7] text-[#c8cbe4] max-[760px]:text-[8px]"
					>
						<span class="text-white/40 tabular-nums">{index + 1}</span>
						<span class="flex min-w-0 items-center gap-1.25">
							<Avatar seed={entry.name} size={15} class="ring-1 ring-white/10" />
							<span class="truncate font-display tracking-[0.02em]">{entry.name}</span>
						</span>
						<span class="text-[8.5px] text-hot tabular-nums max-[760px]:text-[7.5px]"
							>{formatSignedTokenAmount(entry.netUnits, decimals, 3)}</span
						>
					</div>
				{/each}
			{:else}
				<div class="pl-0.5 text-[9px] text-white/20">—</div>
			{/if}
		</div>
	</div>

	<RecentRolls />
</aside>
