import { browser } from '$app/env';
import { requestMarket } from '#lib/api/game';
import type { Candle } from '#lib/game/types';
import { MAX_CANDLES, mergeCandles, upsertCandle } from '#lib/game/candles';
import { BinanceSocket } from '#lib/game/binance-socket';
import { fetchBinanceCandles } from '#lib/game/binance-rest';

const POLL_INTERVAL_MS = 1600;

export class MarketStore {
	candles = $state<Candle[]>([]);
	price = $state<number | null>(null);
	source = $state<'idle' | 'connecting' | 'ws' | 'poll' | 'offline'>('idle');
	lastUpdate = $state(0);

	private started = false;
	private pollTimer: ReturnType<typeof setTimeout> | null = null;
	private polling = false;
	private directFeed = false;

	private socket = new BinanceSocket({
		onOpen: () => {
			this.source = 'ws';
			void this.refreshHistory();
		},
		onCandle: (candle) => {
			this.applyCandle(candle);
			this.source = 'ws';
		},
		onDown: () => {
			this.source = 'offline';
			this.startPolling();
		}
	});

	seed(candles: Candle[]): void {
		if (!candles.length) return;
		this.candles = candles.slice(-MAX_CANDLES);
		this.price = this.candles[this.candles.length - 1].close;
	}

	/** Demo-only deployments read history from Binance instead of the API. */
	setDirectFeed(enabled: boolean): void {
		this.directFeed = enabled;
	}

	start(): void {
		if (!browser || this.started) return;
		this.started = true;
		this.source = 'connecting';
		this.socket.connect();
		void this.refreshHistory();
		this.startPolling();
	}

	stop(): void {
		this.started = false;
		this.socket.close();
		if (this.pollTimer) clearTimeout(this.pollTimer);
		this.pollTimer = null;
		this.polling = false;
		this.source = 'idle';
	}

	private startPolling(): void {
		if (this.polling || !this.started) return;
		this.polling = true;
		const loop = async () => {
			if (!this.polling || !this.started) return;
			if (this.source !== 'ws') await this.refreshHistory(220);
			this.pollTimer = setTimeout(loop, POLL_INTERVAL_MS);
		};
		void loop();
	}

	private async refreshHistory(limit = 260): Promise<void> {
		const candles = this.directFeed
			? await fetchBinanceCandles(limit)
			: ((await requestMarket(limit))?.candles ?? null);
		if (!candles) {
			if (this.source !== 'ws') this.source = 'offline';
			return;
		}
		if (!candles.length) return;
		this.mergeHistory(candles);
		if (this.source !== 'ws') this.source = 'poll';
	}

	private mergeHistory(incoming: Candle[]): void {
		if (!incoming.length) return;
		const list = mergeCandles(this.candles, incoming);
		this.candles = list;
		this.price = list[list.length - 1]?.close ?? this.price;
		this.lastUpdate = Date.now();
	}

	private applyCandle(candle: Candle): void {
		const next = upsertCandle(this.candles, candle);
		if (!next) return;
		this.candles = next;
		this.price = candle.close;
		this.lastUpdate = Date.now();
	}
}
