<script lang="ts">
	import { onMount } from 'svelte';
	import type {
		AreaData,
		IChartApi,
		IPriceLine,
		ISeriesApi,
		UTCTimestamp
	} from 'lightweight-charts';
	import { isFlatline } from '#lib/game/economics';
	import { facesFor } from '#lib/game/faces';
	import { useGameContext } from '#lib/game/context';
	import Avatar from './Avatar.svelte';
	import { MOBILE_QUERY, pinLastPrice, tuningFor, type ChartTuning } from './chart/chart-config';

	interface BetMarker {
		id: string;
		name: string;
		avatar: string | null;
		direction: 'up' | 'down';
		status: 'pending' | 'won' | 'lost';
		startX: number;
		startY: number;
		endX: number | null;
		endY: number | null;
		face: string | null;
		win: boolean;
		flat: boolean;
		pending: boolean;
		labelLift: number;
		endLabelLift: number;
	}

	const { game, market } = useGameContext();

	let host = $state<HTMLDivElement | null>(null);
	let ready = $state(false);
	let markers = $state<BetMarker[]>([]);
	let chart: IChartApi | null = null;
	let series: ISeriesApi<'Area'> | null = null;
	let entryLine: IPriceLine | null = null;
	let follow = true;
	let historyBars = tuningFor(false).historyBars;
	let applyTuning: ((chart: IChartApi, tuning: ChartTuning) => void) | null = null;
	let markerFrame = 0;

	function pin(): void {
		if (!chart) return;
		pinLastPrice(chart, market.candles.length, historyBars);
	}

	function refreshMarkers(): void {
		if (!ready || !host || !chart || !series) {
			markers = [];
			return;
		}

		const timeScale = chart.timeScale();
		const width = host.clientWidth;
		const height = host.clientHeight;
		const next: BetMarker[] = [];

		for (const [index, roll] of game.recentGames.slice(0, 8).entries()) {
			const startX = timeScale.timeToCoordinate(roll.startPriceTs as UTCTimestamp);
			const startY = series.priceToCoordinate(roll.startPrice);
			if (startX === null || startY === null) continue;
			if (Number(startX) < -12 || Number(startX) > width + 12) continue;
			if (Number(startY) < -8 || Number(startY) > height + 8) continue;

			const settled = roll.status === 'won' || roll.status === 'lost';
			const endTs = roll.endPriceTs ?? roll.endTs - 1;
			const endX = settled ? timeScale.timeToCoordinate(endTs as UTCTimestamp) : null;
			const endY =
				settled && roll.endPrice !== null ? series.priceToCoordinate(roll.endPrice) : null;
			const faces = facesFor(roll.id);
			const flat = isFlatline(roll.status, roll.startPrice, roll.endPrice);

			next.push({
				id: roll.id,
				name: roll.name,
				avatar: roll.avatar,
				direction: roll.direction,
				status: settled ? (roll.status === 'won' ? 'won' : 'lost') : 'pending',
				startX: Number(startX),
				startY: Number(startY),
				endX: endX === null ? null : Number(endX),
				endY: endY === null ? null : Number(endY),
				face: settled
					? roll.status === 'won'
						? faces.winFace
						: flat
							? faces.flatFace
							: faces.loseFace
					: null,
				win: roll.status === 'won',
				flat,
				pending: !settled,
				labelLift: index % 2 === 0 ? 38 : 48,
				endLabelLift: index % 2 === 0 ? 30 : 40
			});
		}

		markers = next;
	}

	function scheduleMarkers(): void {
		if (markerFrame) return;
		markerFrame = requestAnimationFrame(() => {
			markerFrame = 0;
			refreshMarkers();
		});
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
			scheduleMarkers();
		};
		mobileQuery.addEventListener('change', onViewportChange);

		const resizeObserver = new ResizeObserver(() => scheduleMarkers());

		(async () => {
			if (!host) return;
			const { applyChartTuning, createGameChart } = await import('./chart/chart-setup');
			if (disposed || !host) return;
			applyTuning = applyChartTuning;

			const handle = createGameChart(host, tuningFor(mobileQuery.matches));
			chart = handle.chart;
			series = handle.series;
			resizeObserver.observe(host);

			chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
				if (!range || !series) return;
				follow = range.to >= market.candles.length - 6;
				scheduleMarkers();
			});

			ready = true;
			scheduleMarkers();
		})();

		return () => {
			disposed = true;
			mobileQuery.removeEventListener('change', onViewportChange);
			resizeObserver.disconnect();
			if (markerFrame) cancelAnimationFrame(markerFrame);
			markerFrame = 0;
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
		scheduleMarkers();
	});

	$effect(() => {
		// Track the feed reference so pending-to-settled updates redraw markers.
		if (game.recentGames) scheduleMarkers();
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
	<div class="absolute inset-0 z-0" bind:this={host}></div>

	<div class="pointer-events-none absolute inset-0 z-20 overflow-hidden">
		<svg class="absolute inset-0 size-full">
			{#each markers as marker (marker.id)}
				{#if marker.endX !== null && marker.endY !== null}
					<line
						x1={marker.startX}
						y1={marker.startY}
						x2={marker.endX}
						y2={marker.endY}
						stroke={marker.win
							? 'rgba(61,255,192,0.34)'
							: marker.flat
								? 'rgba(255,216,77,0.3)'
								: 'rgba(255,46,136,0.32)'}
						stroke-width="1"
						stroke-dasharray="2 4"
					/>
				{/if}
			{/each}
		</svg>

		{#each markers as marker (marker.id)}
			<div class="absolute z-10" style:left={`${marker.startX}px`} style:top={`${marker.startY}px`}>
				<div class="absolute -translate-x-1/2 -translate-y-1/2">
					<div
						class="relative grid place-items-center rounded-full bg-ink/75 p-0.5 ring-1 backdrop-blur-sm {marker.pending
							? 'ring-ice/55'
							: marker.direction === 'up'
								? 'ring-neon/45'
								: 'ring-hot/45'}"
					>
						<Avatar seed={marker.name} avatar={marker.avatar} size={32} />
						{#if marker.pending}
							<span
								class="absolute inset-0 animate-ping rounded-full border border-ice/40 motion-reduce:hidden"
							></span>
						{/if}
					</div>
				</div>
				<div
					class="absolute left-0 -translate-x-1/2 rounded-full bg-ink/90 px-2.5 py-0.5 text-[11px] leading-[1.35] font-bold tracking-[0.03em] whitespace-nowrap text-[#f1f4ff] ring-1 ring-white/15 backdrop-blur-sm"
					style:top={`${-marker.labelLift}px`}
				>
					{marker.name}
				</div>
			</div>

			{#if marker.face && marker.endX !== null && marker.endY !== null}
				<div
					class="absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full ring-1 {marker.win
						? 'shadow-[0_0_16px_rgba(61,255,192,0.35)] ring-neon/55'
						: marker.flat
							? 'shadow-[0_0_16px_rgba(255,216,77,0.3)] ring-flat/50'
							: 'shadow-[0_0_16px_rgba(255,46,136,0.35)] ring-hot/55'}"
					style:left={`${marker.endX}px`}
					style:top={`${marker.endY}px`}
				>
					<img
						src={marker.face}
						alt=""
						class="size-10 rounded-full object-cover"
						draggable="false"
					/>
				</div>
				<div
					class="absolute z-10 -translate-x-1/2 rounded-full bg-ink/90 px-2.5 py-0.5 text-[11px] leading-[1.35] font-bold tracking-[0.03em] whitespace-nowrap text-[#f1f4ff] ring-1 ring-white/15 backdrop-blur-sm"
					style:left={`${marker.endX}px`}
					style:top={`${marker.endY + marker.endLabelLift}px`}
				>
					{marker.name}
				</div>
			{/if}
		{/each}
	</div>
</div>
