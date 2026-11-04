import {
	AreaSeries,
	ColorType,
	CrosshairMode,
	createChart,
	type IChartApi,
	type ISeriesApi
} from 'lightweight-charts';

import type { ChartTuning } from './chart-config';

export interface ChartHandle {
	chart: IChartApi;
	series: ISeriesApi<'Area'>;
}

/** Creates the themed area chart used behind the game stage. */
export function createGameChart(host: HTMLElement, tuning: ChartTuning): ChartHandle {
	const chart = createChart(host, {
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
			barSpacing: 6,
			minBarSpacing: 2,
			lockVisibleTimeRangeOnResize: true
		},
		crosshair: { mode: CrosshairMode.Hidden },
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

	const series = chart.addSeries(AreaSeries, {
		lineColor: '#3dffc0',
		lineWidth: 2,
		topColor: 'rgba(61, 255, 192, 0.07)',
		bottomColor: 'rgba(61, 255, 192, 0)',
		crosshairMarkerVisible: false,
		priceLineVisible: false,
		lastValueVisible: true,
		priceFormat: { type: 'price', precision: 2, minMove: 0.01 }
	});

	return { chart, series };
}

export function applyChartTuning(chart: IChartApi, tuning: ChartTuning): void {
	chart.applyOptions({
		layout: { fontSize: tuning.fontSize },
		rightPriceScale: { minimumWidth: tuning.priceScaleWidth }
	});
}
