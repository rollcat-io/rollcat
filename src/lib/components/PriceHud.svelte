<script lang="ts">
	import { formatPrice } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';

	const { game, market } = useGameContext();

	const price = $derived(market.price);
	const lastCandle = $derived(market.candles[market.candles.length - 1]);
	const previousCandle = $derived(market.candles[market.candles.length - 2]);
	const activeDelta = $derived(game.deltaPercent);
	const oneSecondDelta = $derived(
		lastCandle && previousCandle
			? ((lastCandle.close - previousCandle.close) / previousCandle.close) * 100
			: null
	);
	const delta = $derived(activeDelta ?? oneSecondDelta);
	const state = $derived(
		delta === null || Math.abs(delta) < 0.0001 ? 'flat' : delta > 0 ? 'up' : 'down'
	);
	const source = $derived(market.source);
	const sourceLabel = $derived(
		source === 'ws' ? 'LIVE' : source === 'poll' ? 'FEED' : source === 'offline' ? 'STALE' : 'SYNC'
	);

	const priceTone = $derived(
		state === 'up'
			? 'text-[#cafff1] [text-shadow:0_0_28px_rgba(61,255,192,0.3)]'
			: state === 'down'
				? 'text-[#ffd2e6] [text-shadow:0_0_28px_rgba(255,46,136,0.28)]'
				: 'text-[#f4f7ff] [text-shadow:0_0_26px_rgba(34,232,255,0.18)]'
	);
	const dotTone = $derived(
		source === 'ws' || source === 'poll'
			? 'bg-neon shadow-[0_0_8px_var(--color-neon)] motion-safe:animate-pulse-dot'
			: source === 'offline'
				? 'bg-warn shadow-[0_0_8px_var(--color-warn)]'
				: 'bg-muted'
	);
	const deltaTone = $derived(
		state === 'up' ? 'text-neon' : state === 'down' ? 'text-hot' : 'text-muted-strong'
	);
</script>

<div
	class="pointer-events-none absolute top-[calc(70px_+_env(safe-area-inset-top,0px))] left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-0.5 text-center max-sm:top-[calc(58px_+_env(safe-area-inset-top,0px))]"
>
	<div
		class="flex items-center gap-2 font-display text-sm font-semibold tracking-[0.28em] text-muted-strong [text-shadow:0_0_10px_rgba(174,179,208,0.35)] max-sm:text-[13px] max-sm:tracking-[0.24em]"
	>
		<span class="size-1.5 rounded-full {dotTone}"></span>
		SOL / USD
	</div>
	<div class="flex items-baseline gap-2">
		<span
			class="font-display text-[clamp(26px,4.4vw,44px)] leading-none font-bold tracking-[0.01em] tabular-nums transition-[color,text-shadow] duration-[250ms] {priceTone}"
		>
			{formatPrice(price)}
		</span>
	</div>
	<div class="flex items-center gap-2 tracking-[0.18em] text-muted">
		{#if delta !== null}
			<span class="text-[15px] font-semibold tabular-nums {deltaTone}">
				{state === 'up' ? '+' : ''}{delta.toFixed(3)}%
			</span>
		{/if}
		<span class="text-[10px] tracking-[0.24em] opacity-65">{sourceLabel}</span>
	</div>
</div>
