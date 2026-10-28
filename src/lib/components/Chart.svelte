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

	const MOBILE_QUERY = '(max-width: 700px)';
	const CHART_TUNING = {
		mobile: { fontSize: 8, priceScaleWidth: 42, rightOffset: 1, historyBars: 30 },
		desktop: { fontSize: 9, priceScaleWidth: 62, rightOffset: 1, historyBars: 50 }
	};

	let host = $state<HTMLDivElement | null>(null);
	let ready = $state(false);
	let chart: IChartApi | null = null;
	let series: ISeriesApi<'Area'> | null = null;
	let entryLine: IPriceLine | null = null;
	let follow = true;
	let initialized = false;
	let rightOffset = CHART_TUNING.desktop.rightOffset;
	let historyBars = CHART_TUNING.desktop.historyBars;

	onMount(() => {
		let disposed = false;
		const mobileQuery = window.matchMedia(MOBILE_QUERY);
		const tuningFor = (mobile: boolean) => (mobile ? CHART_TUNING.mobile : CHART_TUNING.desktop);
		const initialTuning = tuningFor(mobileQuery.matches);
		rightOffset = initialTuning.rightOffset;
		historyBars = initialTuning.historyBars;

		const onViewportChange = (event: MediaQueryListEvent): void => {
			const next = tuningFor(event.matches);
			rightOffset = next.rightOffset;
			historyBars = next.historyBars;
			chart?.applyOptions({
				layout: { fontSize: next.fontSize },
				rightPriceScale: { minimumWidth: next.priceScaleWidth },
				timeScale: { rightOffset: next.rightOffset }
			});
			if (follow) chart?.timeScale().scrollToRealTime();
		};
		mobileQuery.addEventListener('change', onViewportChange);

		(async () => {
			if (!host) return;
			const { createChart, AreaSeries, ColorType, CrosshairMode } =
				await import('lightweight-charts');
			if (disposed || !host) return;

			const tuning = tuningFor(mobileQuery.matches);

			chart = createChart(host, {
				autoSize: true,
				layout: {
					background: { type: ColorType.Solid, color: 'transparent' },
					textColor: 'rgba(170, 176, 210, 0.55)',
					fontFamily: 'Orbitron Variable, ui-monospace, monospace',
					fontSize: tuning.fontSize,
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
					minimumWidth: tuning.priceScaleWidth
				},
				timeScale: {
					visible: false,
					borderVisible: false,
					timeVisible: true,
					secondsVisible: true,
					rightOffset: tuning.rightOffset,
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
		if (!initialized) {
			initialized = true;
			const visible = Math.min(historyBars, data.length);
			const from = Math.max(0, data.length + rightOffset - visible);
			chart.timeScale().setVisibleLogicalRange({ from, to: data.length + rightOffset });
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

<div
	class="pointer-events-auto absolute inset-x-0 top-[calc(52px_+_env(safe-area-inset-top,0px))] bottom-[92px] z-[5] max-[700px]:top-[calc(46px_+_env(safe-area-inset-top,0px))] max-[700px]:bottom-[172px]"
	aria-hidden="true"
>
	<div
		class="pointer-events-none absolute inset-[10%_8%] bg-[radial-gradient(ellipse_at_50%_55%,rgba(34,232,255,0.045),transparent_62%)] blur-[20px]"
	></div>
	<div class="absolute inset-0" bind:this={host}></div>
</div>
