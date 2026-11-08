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
	import { MOBILE_QUERY, pinLastPrice, tuningFor, type ChartTuning } from './chart/chart-config';

	const { game, market } = useGameContext();

	let host = $state<HTMLDivElement | null>(null);
	let ready = $state(false);
	let chart: IChartApi | null = null;
	let series: ISeriesApi<'Area'> | null = null;
	let entryLine: IPriceLine | null = null;
	let follow = true;
	let historyBars = tuningFor(false).historyBars;
	let applyTuning: ((chart: IChartApi, tuning: ChartTuning) => void) | null = null;

	function pin(): void {
		if (!chart) return;
		pinLastPrice(chart, market.candles.length, historyBars);
	}

	onMount(() => {
		let disposed = false;
		const mobileQuery = window.matchMedia(MOBILE_QUERY);
		const initialTuning = tuningFor(mobileQuery.matches);
		historyBars = initialTuning.historyBars;

		const onViewportChange = (event: MediaQueryListEvent): void => {
			const next = tuningFor(event.matches);
			historyBars = next.historyBars;
			if (chart && applyTuning) applyTuning(chart, next);
			if (follow) pin();
		};
		mobileQuery.addEventListener('change', onViewportChange);

		(async () => {
			if (!host) return;
			const { applyChartTuning, createGameChart } = await import('./chart/chart-setup');
			if (disposed || !host) return;
			applyTuning = applyChartTuning;

			const handle = createGameChart(host, tuningFor(mobileQuery.matches));
			chart = handle.chart;
			series = handle.series;

			chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
				if (!range || !series) return;
				follow = range.to >= market.candles.length - 6;
			});

			ready = true;
		})();

		return () => {
			disposed = true;
			mobileQuery.removeEventListener('change', onViewportChange);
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
		if (follow) pin();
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

<div
	class="pointer-events-auto absolute inset-x-0 top-[calc(52px+env(safe-area-inset-top,0px))] bottom-23 z-5 max-[700px]:top-[calc(46px+env(safe-area-inset-top,0px))] max-[700px]:bottom-43"
	aria-hidden="true"
>
	<div
		class="pointer-events-none absolute inset-[10%_8%] bg-[radial-gradient(ellipse_at_50%_55%,rgba(34,232,255,0.045),transparent_62%)] blur-[20px]"
	></div>
	<div class="absolute inset-0" bind:this={host}></div>
</div>
