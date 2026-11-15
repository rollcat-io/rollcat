import type { Candle } from './types';

const REST_URLS = [
	'https://data-api.binance.vision/api/v3/klines',
	'https://api.binance.com/api/v3/klines'
];
const TIMEOUT_MS = 4000;

/** [openTime, open, high, low, close, volume, ...] */
type KlineRow = [number, string, string, string, string, string, ...unknown[]];

/**
 * Browser-side SOL/USD history for demo-only deployments that do not run the
 * Rust API. The websocket keeps streaming new candles either way.
 */
export async function fetchBinanceCandles(limit: number): Promise<Candle[] | null> {
	const size = Math.max(1, Math.min(1000, Math.trunc(limit)));

	for (const endpoint of REST_URLS) {
		try {
			const url = `${endpoint}?symbol=SOLUSDT&interval=1s&limit=${size}`;
			const response = await fetch(url, {
				headers: { accept: 'application/json' },
				signal: AbortSignal.timeout(TIMEOUT_MS)
			});
			if (!response.ok) continue;

			const rows = (await response.json()) as KlineRow[];
			if (!Array.isArray(rows)) continue;

			const candles = rows
				.map((row): Candle | null => {
					const close = Number(row[4]);
					if (!Number.isFinite(close) || close <= 0) return null;
					return {
						time: Math.floor(Number(row[0]) / 1000),
						open: Number(row[1]),
						high: Number(row[2]),
						low: Number(row[3]),
						close,
						volume: Number(row[5]) || 0
					};
				})
				.filter((candle): candle is Candle => candle !== null);

			if (candles.length) return candles;
		} catch {
			// Try the next mirror.
		}
	}

	return null;
}
