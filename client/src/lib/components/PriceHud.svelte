<script lang="ts">
	import { formatPrice } from '#lib/game/economics';
	import { useGameContext } from '#lib/game/context';
	import solanaIcon from '../assets/solana-icon.svg';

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

	const priceTone = $derived(
		state === 'up'
			? 'text-[#cafff1] [text-shadow:0_0_28px_rgba(61,255,192,0.3)]'
			: state === 'down'
				? 'text-[#ffd2e6] [text-shadow:0_0_28px_rgba(255,46,136,0.28)]'
				: 'text-[#f4f7ff] [text-shadow:0_0_26px_rgba(34,232,255,0.18)]'
	);
	const deltaTone = $derived(
		state === 'up' ? 'text-neon' : state === 'down' ? 'text-hot' : 'text-muted-strong'
	);
</script>

<div
	class="pointer-events-none absolute left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1 text-center {game.demoOnly
		? 'top-[calc(84px+env(safe-area-inset-top,0px))] max-sm:top-[calc(68px+env(safe-area-inset-top,0px))]'
		: 'top-[calc(132px+env(safe-area-inset-top,0px))] max-sm:top-[calc(102px+env(safe-area-inset-top,0px))]'}"
>
	<div class="flex items-center gap-2.5">
		<span class="sr-only">SOL</span>
		<span
			class="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border border-white/10 bg-[#07050f] max-sm:size-10"
			aria-hidden="true"
		>
			<img src={solanaIcon} alt="" class="size-10 max-sm:size-8" draggable="false" />
		</span>
		<span
			class="font-display text-[clamp(26px,4.4vw,44px)] leading-none font-bold tracking-[0.01em] tabular-nums transition-[color,text-shadow] duration-250 {priceTone}"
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
	</div>
</div>
