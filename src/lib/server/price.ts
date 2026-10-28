import type { Candle } from '#lib/game/types';

const ENDPOINTS = [
	'https://data-api.binance.vision/api/v3/klines',
	'https://api.binance.com/api/v3/klines'
];

const SYMBOL = 'SOLUSDT';
const REQUEST_TIMEOUT_MS = 5000;

interface CacheEntry {
	candles: Candle[];
	expires: number;
}

let marketCache: CacheEntry | null = null;
const priceCache = new Map<string, { price: number; expires: number }>();

export class PriceFeedError extends Error {}

function parseKlines(data: unknown): Candle[] {
	if (!Array.isArray(data)) throw new PriceFeedError('Unexpected price feed response');
	return data
		.map((row) => {
			if (!Array.isArray(row)) return null;
			const time = Number(row[0]) / 1000;
			const open = Number(row[1]);
			const high = Number(row[2]);
			const low = Number(row[3]);
			const close = Number(row[4]);
			const volume = Number(row[5]);
			if (
				!Number.isFinite(time) ||
				!Number.isFinite(open) ||
				!Number.isFinite(high) ||
				!Number.isFinite(low) ||
				!Number.isFinite(close)
			) {
				return null;
			}
			return { time, open, high, low, close, volume: Number.isFinite(volume) ? volume : 0 };
		})
		.filter((candle): candle is Candle => candle !== null);
}

async function fetchKlines(params: URLSearchParams): Promise<Candle[]> {
	let lastError: unknown;

	for (const endpoint of ENDPOINTS) {
		const url = new URL(endpoint);
		url.searchParams.set('symbol', SYMBOL);
		url.searchParams.set('interval', '1s');
		for (const [key, value] of params) url.searchParams.set(key, value);

		try {
			const response = await fetch(url, {
				headers: { accept: 'application/json' },
				signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
			});
			if (!response.ok) {
				throw new PriceFeedError(`Price feed returned ${response.status}`);
			}
			const candles = parseKlines(await response.json());
			if (candles.length === 0) throw new PriceFeedError('Price feed returned no candles');
			return candles;
		} catch (error) {
			lastError = error;
		}
	}

	throw lastError instanceof Error ? lastError : new PriceFeedError('Price feed unavailable');
}

export async function getMarket(limit = 180): Promise<{ candles: Candle[]; source: 'binance' }> {
	const safeLimit = Math.min(500, Math.max(20, Math.round(limit)));
	if (marketCache && marketCache.expires > Date.now() && marketCache.candles.length >= safeLimit) {
		return { candles: marketCache.candles.slice(-safeLimit), source: 'binance' };
	}

	const candles = await fetchKlines(new URLSearchParams({ limit: String(safeLimit) }));
	marketCache = { candles, expires: Date.now() + 900 };
	return { candles, source: 'binance' };
}

/**
 * Returns the close of the last completed 1-second candle strictly before
 * `timestampSeconds`.
 *
 * Using a completed candle (rather than a still-forming one or the candle that
 * starts exactly at the boundary) means the stored start/end price can always
 * be reproduced later from the stored timestamps. A zero-volume candle inherits
 * the prior close from Binance.
 */
export async function getPriceAt(
	_source: string,
	timestampSeconds: number
): Promise<number | null> {
	const ts = Math.floor(timestampSeconds);
	const cacheKey = String(ts);
	const cached = priceCache.get(cacheKey);
	if (cached && cached.expires > Date.now()) return cached.price;

	const candles = await fetchKlines(
		new URLSearchParams({
			startTime: String((ts - 60) * 1000),
			endTime: String((ts - 1) * 1000),
			limit: '200'
		})
	);
	const eligible = candles.filter((candle) => candle.time < ts);
	const candle = eligible[eligible.length - 1];
	if (!candle) return null;

	const isFresh = ts >= Math.floor(Date.now() / 1000) - 5;
	priceCache.set(cacheKey, {
		price: candle.close,
		expires: Date.now() + (isFresh ? 5_000 : 10 * 60_000)
	});
	if (priceCache.size > 2000) {
		const now = Date.now();
		for (const [key, entry] of priceCache) {
			if (entry.expires <= now) priceCache.delete(key);
		}
	}
	return candle.close;
}
