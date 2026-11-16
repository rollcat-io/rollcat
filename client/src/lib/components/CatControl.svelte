<script lang="ts">
	import type { Direction } from '#lib/game/types';
	import { useGameContext } from '#lib/game/context';
	import BalanceBubble from './cat/BalanceBubble.svelte';
	import CatDial from './cat/CatDial.svelte';

	const { game, market } = useGameContext();

	const active = $derived(game.active);
	const config = $derived(game.config);
	const mode = $derived(game.mode);
	const balance = $derived(game.balanceUnits);
	const decimals = $derived(config?.tokenDecimals ?? 6);
	const tied = $derived(Boolean(active) && game.isTied);
	const losing = $derived(Boolean(active) && !tied && !game.isWinning);
	const livePaused = $derived(mode === 'live' && !config?.playEnabled);
	const waitingForPrice = $derived(market.price === null);
	const blocked = $derived(game.placing || livePaused || waitingForPrice);
	const spinning = $derived(active !== null);
	let dragging = $state(false);

	const ringRadius = 90;
	const ringLength = 2 * Math.PI * ringRadius;
	const ringOffset = $derived(ringLength * game.roundProgress);
	const secondsLeft = $derived((game.remainingMs / 1000).toFixed(game.remainingMs < 3000 ? 1 : 0));
	const delta = $derived(game.deltaPercent);

	const statusLabel = $derived(
		game.placing
			? 'LOCKING IN'
			: livePaused
				? 'LIVE PAUSED'
				: waitingForPrice
					? 'SYNCING FEED'
					: null
	);

	const arcColor = $derived(
		tied
			? 'stroke-flat [filter:drop-shadow(0_0_6px_rgba(255,216,77,0.7))]'
			: losing
				? 'stroke-hot [filter:drop-shadow(0_0_6px_rgba(255,46,136,0.65))]'
				: 'stroke-neon [filter:drop-shadow(0_0_6px_rgba(61,255,192,0.65))]'
	);

	const timerTone = $derived(
		tied
			? 'text-flat'
			: active?.direction === 'up'
				? 'text-neon/85'
				: active?.direction === 'down'
					? 'text-hot/85'
					: 'text-muted-strong'
	);

	function place(direction: Direction): void {
		void game.place(direction);
	}
</script>

<div
	class="stage pointer-events-auto relative flex flex-col items-center gap-4 motion-safe:animate-cat-in [@media(max-height:720px)]:gap-2"
	aria-label={spinning ? `${active?.direction} round in progress` : 'Place a bet'}
>
	{#if spinning}
		<div
			class="direction inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-display text-[9px] font-bold tracking-[0.22em] {active?.direction ===
			'up'
				? 'border-neon/40 bg-neon/5 text-neon'
				: 'border-hot/40 bg-hot/5 text-hot'}"
		>
			<span class="text-[13px]">{active?.direction === 'up' ? '↑' : '↓'}</span>
			{active?.direction.toUpperCase()}
		</div>
	{/if}

	<div class="relative">
		<CatDial
			{active}
			{spinning}
			{tied}
			{losing}
			{blocked}
			{arcColor}
			{ringRadius}
			{ringLength}
			{ringOffset}
			onPlace={place}
			onDragChange={(value) => (dragging = value)}
		/>
		<!-- Shallow ~30° up-right of the cat, a little clear of the dial. -->
		<div class="pointer-events-none absolute bottom-[calc(50%+25%)] left-[calc(50%+42%)] z-10">
			<BalanceBubble
				{balance}
				{decimals}
				symbol={config?.tokenSymbol ?? 'RC'}
				live={mode === 'live'}
			/>
		</div>
	</div>

	<div
		class="absolute top-full left-1/2 mt-1 flex -translate-x-1/2 flex-col items-center gap-1 whitespace-nowrap transition-opacity duration-150 {dragging
			? 'opacity-0'
			: 'opacity-100'}"
	>
		{#if spinning}
			<div
				class="timer font-display text-[12px] leading-none font-semibold tracking-[0.18em] tabular-nums {timerTone}"
			>
				{tied ? 'FLATLINED' : `${secondsLeft}s`}
			</div>
			{#if delta !== null}
				<div
					class="text-[9px] leading-none tracking-[0.2em] tabular-nums {tied
						? 'text-flat/70'
						: losing
							? 'text-hot/70'
							: 'text-neon/70'}"
				>
					{delta > 0 ? '+' : ''}{delta.toFixed(3)}%
				</div>
			{/if}
		{:else if statusLabel}
			<div
				class="font-display text-[10px] font-semibold tracking-[0.22em] {blocked
					? 'text-warn/90'
					: 'text-[#dfe3f7]/80'}"
			>
				{statusLabel}
			</div>
		{/if}
	</div>
</div>
