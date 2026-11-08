import type { IChartApi } from 'lightweight-charts';

export const MOBILE_QUERY = '(max-width: 700px)';

/**
 * Where the newest candle sits, as a fraction of the plot width. Grid lines
 * split the plot into 8 columns, i.e. 7 lines; the 5th line is one position
 * right of the centre (4/8), leaving the rest of the width as runway for new
 * candles.
 */
const PLOT_SECTIONS = 8;
const LAST_PRICE_SECTION = 5;
const LAST_PRICE_ANCHOR = LAST_PRICE_SECTION / PLOT_SECTIONS;

export interface ChartTuning {
	fontSize: number;
	priceScaleWidth: number;
	historyBars: number;
}

// historyBars counts every visible slot, part of which is the empty runway.
export const CHART_TUNING = {
	mobile: { fontSize: 8, priceScaleWidth: 42, historyBars: 60 },
	desktop: { fontSize: 9, priceScaleWidth: 62, historyBars: 100 }
} satisfies Record<string, ChartTuning>;

export function tuningFor(mobile: boolean): ChartTuning {
	return mobile ? CHART_TUNING.mobile : CHART_TUNING.desktop;
}

/**
 * Pins the newest candle to LAST_PRICE_ANCHOR of the plot width, one grid line
 * right of centre instead of hugging the right edge. A zoomed-in view is
 * preserved (live ticks must not fight the user's zoom); when there is less
 * history than a full window the range shrinks rather than scrolls, keeping
 * every candle on screen.
 */
export function pinLastPrice(chart: IChartApi, length: number, historyBars: number): void {
	if (!length) return;
	const timeScale = chart.timeScale();
	const maxVisible = Math.min(historyBars, (length - 0.5) / LAST_PRICE_ANCHOR);
	const current = timeScale.getVisibleLogicalRange();
	const currentVisible = current ? current.to - current.from + 1 : maxVisible;
	const visible = Math.max(1, Math.min(currentVisible, maxVisible));
	const from = length - 1 - (visible * LAST_PRICE_ANCHOR - 0.5);
	timeScale.setVisibleLogicalRange({ from, to: from + visible - 1 });
}
