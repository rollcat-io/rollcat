import type { Candle } from './types';

export const MAX_CANDLES = 360;

export interface BinanceKlineMessage {
	e?: string;
	k?: {
		t: number;
		o: string;
		h: string;
		l: string;
		c: string;
		v: string;
	};
}

/** Converts a Binance 1s kline frame into a candle, or null when malformed. */
export function candleFromKline(message: BinanceKlineMessage): Candle | null {
	const k = message.k;
	if (!k) return null;
	const open = Number(k.o);
	const high = Number(k.h);
	const low = Number(k.l);
	const close = Number(k.c);
	const volume = Number(k.v);
	if (!Number.isFinite(close) || close <= 0) return null;
	return {
		time: Math.floor(k.t / 1000),
		open,
		high,
		low,
		close,
		volume: Number.isFinite(volume) ? volume : 0
	};
}

/** Merges history by timestamp, keeping the newest candle per slot. */
export function mergeCandles(current: Candle[], incoming: Candle[], max = MAX_CANDLES): Candle[] {
	if (!incoming.length) return current;
	const merged = new Map<number, Candle>();
	for (const candle of current) merged.set(candle.time, candle);
	for (const candle of incoming) merged.set(candle.time, candle);
	return [...merged.values()].sort((a, b) => a.time - b.time).slice(-max);
}

/** Applies one live candle, or returns null when it is older than the tail. */
export function upsertCandle(
	current: Candle[],
	candle: Candle,
	max = MAX_CANDLES
): Candle[] | null {
	const last = current[current.length - 1];
	if (!last) return [candle];
	if (candle.time === last.time) return [...current.slice(0, -1), candle];
	if (candle.time > last.time) return [...current.slice(-(max - 1)), candle];
	return null;
}
