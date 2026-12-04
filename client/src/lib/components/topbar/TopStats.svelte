<script lang="ts">
	import { formatTokenAmount } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';

	type Move = 'up' | 'down' | 'side';

	const { game } = useGameContext();

	const decimals = $derived(game.config?.decimals ?? 9);

	const moves = $derived(
		game.recentGames
			.filter((roll) => roll.status !== 'pending' && roll.endPrice !== null)
			.slice(0, 14)
			.map((roll) => ({
				id: roll.id,
				move: priceMove(roll.startPrice, roll.endPrice as number)
			}))
	);

	const total = $derived(game.rollStats.wins + game.rollStats.losses);
	const winRate = $derived(total ? Math.round((game.rollStats.wins / total) * 100) : null);

	const moveTotal = $derived(game.rollStats.up + game.rollStats.down + game.rollStats.side);
	const upShare = $derived(share(game.rollStats.up, moveTotal));
	const downShare = $derived(share(game.rollStats.down, moveTotal));
	const sideShare = $derived(share(game.rollStats.side, moveTotal));
	const upPct = $derived(Math.round(upShare * 100));
	const downPct = $derived(Math.round(downShare * 100));
	const sidePct = $derived(Math.max(0, 100 - upPct - downPct));

	const pnlText = $derived(
		`${game.housePnlUnits > 0 ? '+' : game.housePnlUnits < 0 ? '−' : ''}${formatTokenAmount(
			Math.abs(game.housePnlUnits),
			decimals,
			3
		)}`
	);

	const winningsText = $derived(
		game.winningsAvailableUnits === null
			? '—'
			: formatTokenAmount(game.winningsAvailableUnits, decimals, 2)
	);

	function priceMove(start: number, end: number): Move {
		if (end > start) return 'up';
		if (end < start) return 'down';
		return 'side';
	}

	function arrow(move: Move): string {
		if (move === 'up') return '↑';
		if (move === 'down') return '↓';
		return '→';
	}

	function badge(move: Move): string {
		if (move === 'up') return 'border-neon bg-neon/10 text-neon';
		if (move === 'down') return 'border-hot bg-hot/10 text-hot';
		return 'border-flat bg-flat/10 text-flat';
	}

	function share(count: number, all: number): number {
		return all ? count / all : 0;
	}
</script>

<div
	class="pointer-events-none relative z-40 flex min-h-12 items-center gap-2 border-b border-violet/20 bg-[linear-gradient(90deg,rgba(164,92,255,0.1),rgba(34,232,255,0.06)_50%,rgba(255,46,136,0.08))] px-3 pt-[calc(7px+env(safe-area-inset-top,0px))] pb-1.5 max-sm:min-h-9 max-sm:gap-1 max-sm:px-2 max-sm:pt-[calc(5px+env(safe-area-inset-top,0px))] max-sm:pb-1 sm:gap-3"
	aria-label="Live game stats"
>
	<div class="flex min-w-0 flex-1 items-center gap-1 sm:gap-3">
		<div
			class="flex shrink-0 items-center gap-1.5"
			role="group"
			aria-label={`${game.onlineCount} users online`}
		>
			<span class="relative inline-flex" aria-hidden="true">
				<svg
					class="size-4 text-muted-strong max-sm:size-3.5 sm:size-[18px]"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="1.8"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<circle cx="12" cy="8" r="3.5" />
					<path d="M5 20.5c.7-3.6 3.4-5.5 7-5.5s6.3 1.9 7 5.5" />
				</svg>
				<span
					class="absolute -right-0.5 -bottom-0.5 size-1.5 rounded-full bg-neon shadow-[0_0_6px_var(--color-neon)] max-sm:size-1"
				></span>
			</span>
			<span
				class="font-display text-[12px] font-bold text-[#e9ecff] tabular-nums max-sm:text-[10px] sm:text-[13px]"
				>{game.onlineCount}</span
			>
		</div>

		<span class="hidden h-4 w-px shrink-0 bg-white/10 sm:block" aria-hidden="true"></span>

		<button
			type="button"
			class="group pointer-events-auto relative flex shrink-0 cursor-help items-center gap-1.5 border-0 bg-transparent p-0"
			aria-label="House PnL"
		>
			<svg
				class="size-4 text-muted-strong transition-colors group-hover:text-[#e9ecff] max-sm:size-3.5 sm:size-[18px]"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.8"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path d="M4 10.5 12 4l8 6.5" />
				<path d="M6 9.5V20h12V9.5" />
				<path d="M10 20v-5h4v5" />
			</svg>
			<span
				class="font-display text-[12px] font-bold tabular-nums max-sm:text-[10px] sm:text-[13px] {game.housePnlUnits >
				0
					? 'text-neon'
					: game.housePnlUnits < 0
						? 'text-hot'
						: 'text-muted-strong'}">{pnlText}</span
			>
			<span
				class="pointer-events-none absolute top-[calc(100%+8px)] left-0 z-40 hidden rounded-lg border border-white/10 bg-[#080514]/97 px-2.5 py-1.5 text-[9px] font-normal tracking-normal whitespace-nowrap text-muted-strong shadow-[0_12px_36px_rgba(0,0,0,0.6)] backdrop-blur-md group-hover:block group-focus-visible:block"
			>
				House PnL
			</span>
		</button>

		<span class="hidden h-4 w-px shrink-0 bg-white/10 sm:block" aria-hidden="true"></span>

		<button
			type="button"
			class="group pointer-events-auto relative flex shrink-0 cursor-help items-center gap-1.5 border-0 bg-transparent p-0"
			aria-label="Winnings available"
		>
			<svg
				class="size-4 text-warn transition-colors group-hover:text-[#ffd28a] max-sm:size-3.5 sm:size-[18px]"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.8"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path
					d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z"
				/>
				<path d="M2 9v1c0 1.1.9 2 2 2h1" />
				<path d="M16 11h.01" />
			</svg>
			<span
				class="font-display text-[12px] font-bold text-[#e9ecff] tabular-nums max-sm:text-[10px] sm:text-[13px]"
				>{winningsText}</span
			>
			<span
				class="pointer-events-none absolute top-[calc(100%+8px)] left-0 z-40 hidden rounded-lg border border-white/10 bg-[#080514]/97 px-2.5 py-1.5 text-[9px] font-normal tracking-normal whitespace-nowrap text-muted-strong shadow-[0_12px_36px_rgba(0,0,0,0.6)] backdrop-blur-md group-hover:block group-focus-visible:block"
			>
				Winnings available
			</span>
		</button>

		<span class="hidden h-4 w-px shrink-0 bg-white/10 sm:block" aria-hidden="true"></span>

		<div class="flex shrink-0 items-center gap-1.5">
			<span class="text-[9px] font-semibold tracking-[0.2em] text-muted-strong max-sm:hidden"
				>WINRATE</span
			>
			<span
				class="text-[9px] font-semibold tracking-[0.2em] text-muted-strong max-sm:text-[8px] sm:hidden"
				>W</span
			>
			<span
				class="font-display text-[12px] font-bold text-neon tabular-nums max-sm:text-[10px] sm:text-[13px]"
				>{winRate === null ? '—' : `${winRate}%`}</span
			>
		</div>

		<span class="hidden h-4 w-px shrink-0 bg-white/10 sm:block" aria-hidden="true"></span>

		<span class="shrink-0 text-[9px] font-semibold tracking-[0.2em] text-muted-strong max-sm:hidden"
			>LAST ROLLS</span
		>

		<div
			class="flex min-w-0 flex-1 items-center justify-start gap-1 overflow-hidden max-sm:gap-0.5 sm:gap-1.5"
			aria-hidden="true"
		>
			{#each moves as item, index (item.id)}
				<span
					class="grid size-4 shrink-0 place-items-center rounded-full border font-display text-[11px] leading-none max-sm:size-3.5 max-sm:text-[9px] sm:size-7 sm:text-[16px] {badge(
						item.move
					)} {index > 1 ? 'max-sm:hidden' : ''}">{arrow(item.move)}</span
				>
				{#if index === 0 && moves.length > 1}
					<span class="mx-0 h-4 w-0.5 shrink-0 rounded-full bg-white/35 sm:mx-1 sm:h-5"></span>
				{/if}
			{:else}
				<span class="text-[10px] text-white/20">—</span>
			{/each}
		</div>
		<span class="sr-only">
			Last rolls: {moves.length
				? moves.map((item) => item.move).join(', ')
				: 'no settled rounds yet'}
		</span>
	</div>

	<div
		class="h-7 w-[37.5%] shrink-0 max-sm:h-5"
		role="img"
		aria-label={moveTotal
			? `Past ${moveTotal} rounds: ${upPct}% up, ${downPct}% down, ${sidePct}% side`
			: 'No settled rounds yet'}
	>
		<div
			class="flex h-full w-full overflow-hidden rounded-full bg-white/8 text-[9px] font-bold text-ink tabular-nums max-sm:text-[8px] sm:text-[11px]"
		>
			{#if moveTotal}
				<span
					class="flex h-full items-center justify-center overflow-hidden border-r border-ink/15 bg-neon last:border-r-0"
					style:width={`${upShare * 100}%`}
				>
					{#if upShare >= 0.1}
						<span class="flex items-center gap-0.5 sm:gap-1">
							<span class="font-display text-[12px] leading-none max-sm:text-[10px] sm:text-[15px]"
								>{arrow('up')}</span
							>
							<span>{upPct}%</span>
						</span>
					{/if}
				</span>
				<span
					class="flex h-full items-center justify-center overflow-hidden border-r border-ink/15 bg-hot last:border-r-0"
					style:width={`${downShare * 100}%`}
				>
					{#if downShare >= 0.1}
						<span class="flex items-center gap-0.5 sm:gap-1">
							<span class="font-display text-[12px] leading-none max-sm:text-[10px] sm:text-[15px]"
								>{arrow('down')}</span
							>
							<span>{downPct}%</span>
						</span>
					{/if}
				</span>
				<span
					class="flex h-full items-center justify-center overflow-hidden bg-flat"
					style:width={`${sideShare * 100}%`}
				>
					{#if sideShare >= 0.1}
						<span class="flex items-center gap-0.5 sm:gap-1">
							<span class="font-display text-[12px] leading-none max-sm:text-[10px] sm:text-[15px]"
								>{arrow('side')}</span
							>
							<span>{sidePct}%</span>
						</span>
					{/if}
				</span>
			{:else}
				<span class="flex h-full w-full items-center justify-center text-white/25">—</span>
			{/if}
		</div>
	</div>
</div>
