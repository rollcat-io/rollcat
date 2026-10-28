<script lang="ts">
	import { onMount } from 'svelte';
	import type {
		AreaData,
		IChartApi,
		IPriceLine,
		ISeriesApi,
		UTCTimestamp
	} from 'lightweight-charts';
	import { useGameContext } from '#lib/game/context';

	const { game, market } = useGameContext();

	let host = $state<HTMLDivElement | null>(null);
	let ready = $state(false);
	let chart: IChartApi | null = null;
	let series: ISeriesApi<'Area'> | null = null;
	let entryLine: IPriceLine | null = null;
	let follow = true;
	let initialized = false;

	onMount(() => {
		let disposed = false;
		(async () => {
			if (!host) return;
			const { createChart, AreaSeries, ColorType, CrosshairMode } =
				await import('lightweight-charts');
			if (disposed || !host) return;

			chart = createChart(host, {
				autoSize: true,
				layout: {
					background: { type: ColorType.Solid, color: 'transparent' },
					textColor: 'rgba(170, 176, 210, 0.55)',
					fontFamily: 'Orbitron Variable, ui-monospace, monospace',
					fontSize: 9,
					attributionLogo: false
				},
				grid: {
					vertLines: { color: 'rgba(139, 148, 200, 0.055)' },
					horzLines: { color: 'rgba(139, 148, 200, 0.07)' }
				},
				rightPriceScale: {
					borderVisible: false,
					scaleMargins: { top: 0.22, bottom: 0.16 },
					entireTextOnly: true,
					minimumWidth: 62
				},
				timeScale: {
					visible: false,
					borderVisible: false,
					timeVisible: true,
					secondsVisible: true,
					rightOffset: 5,
					barSpacing: 6,
					minBarSpacing: 2,
					lockVisibleTimeRangeOnResize: true
				},
				crosshair: {
					mode: CrosshairMode.Hidden
				},
				handleScroll: {
					mouseWheel: true,
					pressedMouseMove: true,
					horzTouchDrag: true,
					vertTouchDrag: false
				},
				handleScale: {
					axisPressedMouseMove: false,
					mouseWheel: true,
					pinch: true
				}
			});

			series = chart.addSeries(AreaSeries, {
				lineColor: '#3dffc0',
				lineWidth: 2,
				topColor: 'rgba(61, 255, 192, 0.07)',
				bottomColor: 'rgba(61, 255, 192, 0)',
				crosshairMarkerVisible: false,
				priceLineVisible: false,
				lastValueVisible: true,
				priceFormat: { type: 'price', precision: 2, minMove: 0.01 }
			});

			chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
				if (!range || !series) return;
				const length = market.candles.length;
				follow = range.to >= length - 6;
			});

			ready = true;
		})();

		return () => {
			disposed = true;
			if (entryLine && series) series.removePriceLine(entryLine);
			entryLine = null;
			chart?.remove();
			chart = null;
			series = null;
			ready = false;
		};
	});

	$effect(() => {
		if (!ready || !series || !chart) return;
		const candles = market.candles;
		if (!candles.length) return;
		const data: AreaData<UTCTimestamp>[] = candles.map((candle) => ({
			time: candle.time as UTCTimestamp,
			value: candle.close
		}));
		series.setData(data);
		if (!initialized) {
			initialized = true;
			const visible = Math.max(45, Math.min(110, Math.floor((host?.clientWidth ?? 600) / 7)));
			const from = Math.max(0, data.length - visible);
			chart.timeScale().setVisibleLogicalRange({ from, to: data.length + 4 });
		} else if (follow) {
			chart.timeScale().scrollToRealTime();
		}
	});

	$effect(() => {
		if (!ready || !series) return;
		if (entryLine) {
			series.removePriceLine(entryLine);
			entryLine = null;
		}
		const bet = game.active;
		if (bet) {
			entryLine = series.createPriceLine({
				price: bet.entryPrice,
				color: bet.direction === 'up' ? 'rgba(61, 255, 192, 0.7)' : 'rgba(255, 46, 136, 0.7)',
				lineWidth: 1,
				lineStyle: 2,
				axisLabelVisible: true,
				title: 'ENTRY'
			});
		}
	});
</script>

<div class="chart-wrap" aria-hidden="true">
	<div class="grid-glow"></div>
	<div class="host" bind:this={host}></div>
</div>

<style>
	.chart-wrap {
		position: absolute;
		inset: calc(52px + env(safe-area-inset-top, 0px)) 0 92px 0;
		z-index: 5;
		pointer-events: auto;
	}
	.host {
		position: absolute;
		inset: 0;
	}
	.grid-glow {
		position: absolute;
		inset: 10% 8%;
		background: radial-gradient(ellipse at 50% 55%, rgba(34, 232, 255, 0.045), transparent 62%);
		filter: blur(20px);
		pointer-events: none;
	}
	@media (max-width: 700px) {
		.chart-wrap {
			inset: calc(46px + env(safe-area-inset-top, 0px)) 0 172px 0;
		}
	}
</style>
