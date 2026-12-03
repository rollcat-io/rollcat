<script lang="ts">
	import { onMount } from 'svelte';
	import {
		BURJ_FOCUS,
		BURJ_IMAGE,
		BURJ_TOP_INSET,
		type CutsceneLayout,
		type CutscenePhase
	} from '#lib/game/cutscene';

	let { layout, phase }: { layout: CutsceneLayout; phase: CutscenePhase } = $props();

	let entered = $state(false);
	onMount(() => {
		const frame = requestAnimationFrame(() => {
			entered = true;
		});
		return () => cancelAnimationFrame(frame);
	});

	const open = $derived(entered && phase !== 'closing');
	const m = $derived(layout.monitor);
	const chart = $derived(buildChart(m.width, m.height));

	const CANDLE_COUNT = 15;
	const CANDLE_START_MS = 260;
	const CANDLE_STEP_MS = 90;

	/**
	 * The tower's top edge, sampled from the photo (x across the tower, y down
	 * the tower) and normalized. The candle tops are evaluated from this profile,
	 * so the series traces the stepped Burj Khalifa silhouette.
	 */
	const BURJ_EDGE: ReadonlyArray<readonly [number, number]> = [
		[0.0, 0.666],
		[0.043, 0.651],
		[0.086, 0.642],
		[0.129, 0.618],
		[0.172, 0.602],
		[0.216, 0.541],
		[0.259, 0.538],
		[0.302, 0.466],
		[0.345, 0.389],
		[0.388, 0.387],
		[0.431, 0.141],
		[0.474, 0.073],
		[0.517, 0.011],
		[0.56, 0.0],
		[0.603, 0.0],
		[0.647, 0.033],
		[0.69, 0.092],
		[0.733, 0.218],
		[0.776, 0.257],
		[0.819, 0.382],
		[0.862, 0.444],
		[0.905, 0.644],
		[0.948, 0.666],
		[0.991, 0.668]
	];

	const PRICE_MIN = 20;
	const PRICE_MAX = 320;

	interface ChartCandle {
		x: number;
		topY: number;
		bodyTopY: number;
		bodyBottomY: number;
		wickTopY: number;
		wickBottomY: number;
		width: number;
		up: boolean;
		delay: number;
	}

	interface ChartTick {
		y: number;
		label: string;
	}

	function edgeTop(t: number): number {
		if (t <= BURJ_EDGE[0][0]) return BURJ_EDGE[0][1];
		for (let i = 1; i < BURJ_EDGE.length; i += 1) {
			const [x1, y1] = BURJ_EDGE[i];
			if (t <= x1) {
				const [x0, y0] = BURJ_EDGE[i - 1];
				const span = x1 - x0;
				return span <= 0 ? y1 : y0 + ((y1 - y0) * (t - x0)) / span;
			}
		}
		return BURJ_EDGE[BURJ_EDGE.length - 1][1];
	}

	function buildChart(width: number, height: number) {
		const pad = Math.max(2, width * 0.02);
		const step = (width - pad * 2) / Math.max(CANDLE_COUNT - 1, 1);
		const candleWidth = Math.max(4.5, step * 0.72);
		const font = Math.min(12, Math.max(8, width * 0.07));
		const bodyDepth = Math.min(Math.max(height * 0.075, 32), 58);

		const candles: ChartCandle[] = Array.from({ length: CANDLE_COUNT }, (_, index) => {
			const t = CANDLE_COUNT <= 1 ? 0.5 : index / (CANDLE_COUNT - 1);
			const top = edgeTop(t);
			const x = pad + step * index;
			const topY = top * height;
			// Candles sit on top of the silhouette, outside the building, so the
			// tower stays visible behind them and there are clear gaps between them.
			const bodyTop = Math.max(topY - bodyDepth, 0);
			return {
				x,
				topY,
				bodyTopY: bodyTop,
				bodyBottomY: topY,
				wickTopY: Math.max(bodyTop - 10, 0),
				wickBottomY: Math.min(topY + 7, height),
				width: candleWidth,
				up: index < CANDLE_COUNT / 2,
				delay: CANDLE_START_MS + index * CANDLE_STEP_MS
			};
		});

		const priceY = (price: number): number =>
			(1 - (price - PRICE_MIN) / (PRICE_MAX - PRICE_MIN)) * height;

		const ticks: ChartTick[] = [
			{ price: 305, label: 'ATH $305' },
			{ price: 280, label: '$280' },
			{ price: 240, label: '$240' },
			{ price: 200, label: '$200' },
			{ price: 160, label: '$160' },
			{ price: 120, label: '$120' },
			{ price: 80, label: '$80' }
		].map((tick) => ({ y: priceY(tick.price), label: tick.label }));

		const last = candles[candles.length - 1];
		const lastDelay = last.delay;
		const tracePoints = candles
			.map((candle) => `${candle.x.toFixed(2)},${candle.topY.toFixed(2)}`)
			.join(' ');

		return {
			width,
			height,
			pad,
			font,
			candles,
			ticks,
			tracePoints,
			priceTagY: height * 0.92,
			lastDelay,
			crashDelay: lastDelay + 320
		};
	}
</script>

<div
	class="dubai-scene pointer-events-none fixed inset-0 overflow-hidden bg-[#04050d]"
	class:dubai-open={open}
	aria-hidden="true"
>
	<img
		src={BURJ_IMAGE.src}
		alt=""
		class="dubai-photo absolute inset-0 size-full object-cover"
		style:object-position={`${BURJ_FOCUS.x}% ${BURJ_TOP_INSET}px`}
		draggable="false"
	/>
	<div class="dubai-photo-shade absolute inset-0"></div>
	<div class="dubai-sky-glow absolute inset-0"></div>

	<div
		class="dubai-chart absolute"
		style:left={`${m.left}px`}
		style:top={`${m.top}px`}
		style:width={`${m.width}px`}
		style:height={`${m.height}px`}
	>
		<svg
			class="dubai-chart-svg absolute inset-0 size-full overflow-visible"
			viewBox={`0 0 ${chart.width} ${chart.height}`}
			preserveAspectRatio="none"
		>
			<defs>
				<linearGradient id="dubai-up-fill" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stop-color="#6bffc9" />
					<stop offset="55%" stop-color="#26d996" />
					<stop offset="100%" stop-color="#0c7d58" />
				</linearGradient>
				<linearGradient id="dubai-down-fill" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stop-color="#ff6d8c" />
					<stop offset="55%" stop-color="#ff2e5f" />
					<stop offset="100%" stop-color="#a30d2e" />
				</linearGradient>
				<linearGradient id="dubai-trace-fill" x1="0" y1="0" x2="1" y2="0">
					<stop offset="0%" stop-color="#31e6a2" />
					<stop offset="50%" stop-color="#ffe9a8" />
					<stop offset="100%" stop-color="#ff3b62" />
				</linearGradient>
			</defs>

			{#each chart.ticks as tick (tick.label)}
				<line
					class="dubai-tick-mark"
					x1={chart.width}
					y1={tick.y}
					x2={chart.width + 4}
					y2={tick.y}
				/>
				<text
					class="dubai-tick"
					x={chart.width + 7}
					y={tick.y + chart.font * 0.34}
					style:font-size={`${chart.font}px`}>{tick.label}</text
				>
			{/each}

			<line
				class="dubai-axis-line"
				x1={chart.width}
				y1={chart.ticks[0].y}
				x2={chart.width}
				y2={chart.ticks[chart.ticks.length - 1].y}
			/>

			<g class="dubai-candles">
				{#each chart.candles as candle, index (index)}
					<g
						class="dubai-candle"
						class:dubai-candle-up={candle.up}
						class:dubai-candle-down={!candle.up}
						style="animation-delay: {candle.delay}ms"
					>
						<line
							class="dubai-wick"
							x1={candle.x}
							y1={candle.wickTopY}
							x2={candle.x}
							y2={candle.wickBottomY}
						/>
						<rect
							class="dubai-body"
							x={candle.x - candle.width / 2}
							y={candle.bodyTopY}
							width={candle.width}
							height={Math.max(candle.bodyBottomY - candle.bodyTopY, 2)}
							rx="0.8"
						/>
					</g>
				{/each}
			</g>

			<polyline
				class="dubai-trace"
				points={chart.tracePoints}
				style="animation-delay: {chart.lastDelay + 80}ms"
			/>

			<g class="dubai-price-tag" style="animation-delay: {chart.crashDelay}ms">
				<rect
					x={chart.width + 1}
					y={chart.priceTagY - chart.font}
					width={chart.font * 4.6}
					height={chart.font * 2}
					rx="2"
				/>
				<text
					x={chart.width + 4}
					y={chart.priceTagY + chart.font * 0.62}
					style:font-size={`${chart.font}px`}>$38.00</text
				>
			</g>
		</svg>

		<div class="dubai-panel-label absolute">
			<span>SOLANA</span>
		</div>
	</div>

	<div
		class="dubai-crash-flash absolute inset-0"
		style="animation-delay: {chart.crashDelay}ms"
	></div>
	<div class="dubai-vignette absolute inset-0"></div>
	<div class="dubai-grain absolute inset-0"></div>
</div>

<style>
	.dubai-scene {
		z-index: 55;
		opacity: 0;
		transition: opacity 1500ms ease-out;
	}

	.dubai-scene.dubai-open {
		opacity: 1;
		transition-duration: 750ms;
	}

	.dubai-photo {
		transform: scale(1.08);
		filter: saturate(1.12) contrast(1.08) brightness(0.92);
		animation: dubai-drift 14s ease-out both;
	}

	.dubai-photo-shade {
		background:
			linear-gradient(
				180deg,
				rgba(4, 5, 13, 0.42),
				transparent 26%,
				transparent 62%,
				rgba(4, 5, 13, 0.86)
			),
			radial-gradient(ellipse at 50% 44%, transparent 34%, rgba(4, 5, 13, 0.44) 100%);
	}

	.dubai-sky-glow {
		background:
			radial-gradient(ellipse at 50% 12%, rgba(255, 196, 102, 0.1), transparent 46%),
			radial-gradient(ellipse at 20% 78%, rgba(255, 72, 110, 0.12), transparent 52%);
		mix-blend-mode: screen;
		animation: dubai-glow 5.4s ease-in-out infinite;
	}

	.dubai-chart {
		container-type: inline-size;
	}

	.dubai-chart-svg {
		overflow: visible;
	}

	.dubai-axis-line {
		stroke: rgba(186, 206, 255, 0.3);
		stroke-width: 1;
	}

	.dubai-tick-mark {
		stroke: rgba(186, 206, 255, 0.3);
		stroke-width: 1;
	}

	.dubai-tick {
		fill: rgba(214, 226, 255, 0.62);
		font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
		font-weight: 600;
		letter-spacing: 0.01em;
	}

	.dubai-candle {
		opacity: 0;
		animation: dubai-candle-in 340ms cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	.dubai-wick {
		stroke-width: 1.4;
	}

	.dubai-candle-up .dubai-wick {
		stroke: #5cffc1;
		filter: drop-shadow(0 0 3px rgba(49, 230, 162, 0.75));
	}

	.dubai-candle-down .dubai-wick {
		stroke: #ff5c7c;
		filter: drop-shadow(0 0 3px rgba(255, 59, 98, 0.75));
	}

	.dubai-candle-up .dubai-body {
		fill: url(#dubai-up-fill);
		filter: drop-shadow(0 0 5px rgba(49, 230, 162, 0.55));
	}

	.dubai-candle-down .dubai-body {
		fill: url(#dubai-down-fill);
		filter: drop-shadow(0 0 5px rgba(255, 59, 98, 0.55));
	}

	.dubai-body {
		opacity: 0.92;
	}

	.dubai-trace {
		fill: none;
		stroke: url(#dubai-trace-fill);
		stroke-width: 1.6;
		stroke-linejoin: round;
		filter: drop-shadow(0 0 6px rgba(255, 235, 180, 0.55));
		opacity: 0;
		animation: dubai-price-in 500ms ease-out both;
	}

	.dubai-price-tag {
		opacity: 0;
		animation: dubai-price-in 340ms ease-out both;
	}

	.dubai-price-tag rect {
		fill: #ff2e5f;
	}

	.dubai-price-tag text {
		fill: #fff4f6;
		font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
		font-weight: 700;
	}

	.dubai-panel-label {
		top: clamp(4px, 1.4cqi, 14px);
		right: calc(100% + 8px);
		left: auto;
		padding: 3px 7px;
		border: 2px solid rgba(255, 255, 255, 0.92);
		background: rgba(4, 6, 16, 0.38);
		color: #fff;
		font-family: var(--font-display, ui-sans-serif, system-ui, sans-serif);
		font-size: clamp(11px, 3.4cqi, 22px);
		font-weight: 800;
		letter-spacing: 0.02em;
		line-height: 1.1;
		text-shadow: 0 2px 10px rgba(0, 0, 0, 0.55);
		animation: dubai-label-in 600ms cubic-bezier(0.16, 0.9, 0.3, 1) 350ms both;
	}

	@media (max-width: 600px) {
		.dubai-panel-label {
			display: none;
		}
	}

	.dubai-crash-flash {
		background: radial-gradient(ellipse at 50% 62%, rgba(255, 42, 84, 0.42), transparent 62%);
		opacity: 0;
		animation: dubai-crash 900ms ease-out 1 both;
		mix-blend-mode: screen;
	}

	.dubai-vignette {
		background:
			linear-gradient(
				180deg,
				rgba(4, 5, 13, 0.44),
				transparent 20%,
				transparent 62%,
				rgba(4, 5, 13, 0.9)
			),
			radial-gradient(ellipse at 50% 46%, transparent 42%, rgba(4, 5, 13, 0.58) 100%);
	}

	.dubai-grain {
		background-image:
			repeating-linear-gradient(0deg, rgba(210, 226, 255, 0.04) 0 1px, transparent 1px 3px),
			repeating-linear-gradient(90deg, rgba(0, 0, 0, 0.035) 0 1px, transparent 1px 4px);
		mix-blend-mode: overlay;
		opacity: 0.7;
	}

	@keyframes dubai-drift {
		from {
			transform: scale(1.1);
		}
		to {
			transform: scale(1.02);
		}
	}

	@keyframes dubai-glow {
		0%,
		100% {
			opacity: 0.6;
		}
		50% {
			opacity: 1;
		}
	}

	@keyframes dubai-candle-in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@keyframes dubai-price-in {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	@keyframes dubai-label-in {
		from {
			opacity: 0;
			transform: translateY(-6px);
			filter: blur(3px);
		}
	}

	@keyframes dubai-crash {
		0% {
			opacity: 0;
		}
		12% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.dubai-scene {
			transition: none;
		}

		.dubai-photo,
		.dubai-sky-glow,
		.dubai-candle,
		.dubai-price-tag,
		.dubai-trace,
		.dubai-panel-label,
		.dubai-crash-flash {
			animation: none;
			opacity: 1;
		}
	}
</style>
