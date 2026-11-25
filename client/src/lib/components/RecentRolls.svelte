<script lang="ts">
	import { formatTokenAmount, isFlatline } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import Avatar from './Avatar.svelte';

	const { game } = useGameContext();

	const decimals = $derived(game.config?.decimals ?? 9);
	const rolls = $derived(
		game.recentGames.filter((roll) => roll.status === 'won' || roll.status === 'lost')
	);
</script>

<div
	class="pointer-events-auto mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain border-t border-white/8 pt-2 pr-1 pb-4"
>
	<div class="mb-1.5 shrink-0 font-display text-[8px] font-bold tracking-[0.24em] text-muted">
		ROLLS
	</div>
	{#if rolls.length}
		{#each rolls as roll (roll.id)}
			<div class="mb-1.75 flex items-start gap-1.5 last:mb-0">
				<Avatar seed={roll.name} size={16} class="mt-px ring-1 ring-white/10" />
				<p class="text-[9px] leading-[1.45] text-muted-strong">
					<span class="font-display tracking-[0.02em] text-[#e9ecff]">{roll.name}</span>
					rolled {formatTokenAmount(roll.stakeUnits, decimals)} and
					{#if roll.status === 'won'}
						<span class="text-neon">doubled.</span>
					{:else if isFlatline(roll.status, roll.startPrice, roll.endPrice)}
						<span class="text-flat">flatlined.</span>
					{:else}
						<span class="text-hot">got rugged.</span>
					{/if}
				</p>
			</div>
		{/each}
	{:else}
		<div class="pl-0.5 text-[9px] text-white/20">—</div>
	{/if}
</div>
