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
</script>

<div class="hud">
	<div class="label">
		<span
			class="dot"
			class:ok={source === 'ws' || source === 'poll'}
			class:warn={source === 'offline'}
		></span>
		SOL / USD
	</div>
	<div class="price-row">
		<span class="price" class:up={state === 'up'} class:down={state === 'down'}>
			{formatPrice(price)}
		</span>
	</div>
	<div class="meta">
		{#if delta !== null}
			<span class="delta" class:up={state === 'up'} class:down={state === 'down'}>
				{state === 'up' ? '+' : ''}{delta.toFixed(3)}%
			</span>
		{/if}
		<span class="source">{sourceLabel}</span>
	</div>
</div>

<style>
	.hud {
		position: absolute;
		top: calc(70px + env(safe-area-inset-top, 0px));
		left: 50%;
		transform: translateX(-50%);
		z-index: 20;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		pointer-events: none;
		text-align: center;
	}
	.label {
		display: flex;
		align-items: center;
		gap: 6px;
		font-family: var(--font-display);
		font-size: 9px;
		letter-spacing: 0.32em;
		color: var(--muted);
	}
	.dot {
		width: 5px;
		height: 5px;
		border-radius: 999px;
		background: var(--muted);
	}
	.dot.ok {
		background: var(--neon);
		box-shadow: 0 0 8px var(--neon);
		animation: pulse 2s ease-in-out infinite;
	}
	.dot.warn {
		background: #ffb347;
		box-shadow: 0 0 8px #ffb347;
	}
	@keyframes pulse {
		50% {
			opacity: 0.45;
		}
	}
	.price-row {
		display: flex;
		align-items: baseline;
		gap: 8px;
	}
	.price {
		font-family: var(--font-display);
		font-variant-numeric: tabular-nums;
		font-size: clamp(26px, 4.4vw, 44px);
		font-weight: 700;
		letter-spacing: 0.01em;
		line-height: 1;
		color: #f4f7ff;
		text-shadow: 0 0 26px rgba(34, 232, 255, 0.18);
		transition:
			color 0.25s,
			text-shadow 0.25s;
	}
	.price.up {
		color: #cafff1;
		text-shadow: 0 0 28px rgba(61, 255, 192, 0.3);
	}
	.price.down {
		color: #ffd2e6;
		text-shadow: 0 0 28px rgba(255, 46, 136, 0.28);
	}
	.meta {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 9px;
		letter-spacing: 0.18em;
		color: var(--muted);
	}
	.delta {
		color: var(--muted-strong);
		font-variant-numeric: tabular-nums;
	}
	.delta.up {
		color: var(--neon);
	}
	.delta.down {
		color: var(--hot);
	}
	.source {
		font-size: 8px;
		letter-spacing: 0.24em;
		opacity: 0.65;
	}
	@media (max-width: 640px) {
		.hud {
			top: calc(58px + env(safe-area-inset-top, 0px));
		}
		.label {
			font-size: 8px;
			letter-spacing: 0.28em;
		}
	}
</style>
