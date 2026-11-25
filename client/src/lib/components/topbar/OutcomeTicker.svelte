<script lang="ts">
	import { useGameContext } from '#lib/game/context';
	import Avatar from '../Avatar.svelte';

	const { game } = useGameContext();

	const settled = $derived(
		game.recentGames.filter((roll) => roll.status === 'won' || roll.status === 'lost').slice(0, 5)
	);
	const total = $derived(game.rollStats.wins + game.rollStats.losses);
	const winRate = $derived(total ? Math.round((game.rollStats.wins / total) * 100) : null);
</script>

<div
	class="pointer-events-none flex items-center gap-3 overflow-hidden border-b border-violet/20 bg-[linear-gradient(90deg,rgba(164,92,255,0.1),rgba(34,232,255,0.06)_50%,rgba(255,46,136,0.08))] px-3 pt-[calc(6px+env(safe-area-inset-top,0px))] pb-1.5"
	aria-label="Recent round outcomes"
>
	<div class="flex shrink-0 items-baseline gap-1.5 border-r border-white/10 pr-3">
		<span class="font-display text-[10px] font-bold text-neon tabular-nums">
			{winRate === null ? '—' : `${winRate}%`}
		</span>
		<span class="text-[8px] tracking-[0.2em] text-muted">WON</span>
	</div>

	<div
		class="flex min-w-0 flex-1 items-center gap-2.5 overflow-hidden [mask-image:linear-gradient(90deg,#000_88%,transparent)]"
	>
		{#each settled as roll (roll.id)}
			<span class="flex shrink-0 items-center gap-1">
				<Avatar seed={roll.name} size={14} class="ring-1 ring-white/10" />
				<span class="max-w-18 truncate text-[9px] text-muted-strong">{roll.name}</span>
				<span class="text-[9px] {roll.status === 'won' ? 'text-neon' : 'text-hot'}">
					{roll.status === 'won' ? 'won' : 'lost'}
				</span>
			</span>
		{:else}
			<span class="text-[9px] text-white/20">—</span>
		{/each}
	</div>

	<div class="hidden shrink-0 text-[8px] tracking-[0.16em] text-muted tabular-nums sm:block">
		{game.rollStats.wins}W · {game.rollStats.losses}L
	</div>
</div>
