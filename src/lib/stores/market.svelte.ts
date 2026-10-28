import { browser } from '$app/env';
import type { Candle } from '#lib/game/types';

const WS_URLS = [
	'wss://data-stream.binance.vision/ws/solusdt@kline_1s',
	'wss://stream.binance.com:9443/ws/solusdt@kline_1s'
];
const POLL_INTERVAL_MS = 1600;
const MAX_CANDLES = 360;

interface BinanceKlineMessage {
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

export class MarketStore {
	candles = $state<Candle[]>([]);
	price = $state<number | null>(null);
	source = $state<'idle' | 'connecting' | 'ws' | 'poll' | 'offline'>('idle');
	lastUpdate = $state(0);

	private started = false;
	private socket: WebSocket | null = null;
	private socketTimeout: ReturnType<typeof setTimeout> | null = null;
	private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
	private pollTimer: ReturnType<typeof setTimeout> | null = null;
	private polling = false;
	private wsIndex = 0;

	seed(candles: Candle[]): void {
		if (!candles.length) return;
		this.candles = candles.slice(-MAX_CANDLES);
		this.price = this.candles[this.candles.length - 1].close;
	}

	start(): void {
		if (!browser || this.started) return;
		this.started = true;
		this.source = 'connecting';
		this.connectSocket();
		void this.refreshHistory();
		this.startPolling();
	}

	stop(): void {
		this.started = false;
		if (this.socket) {
			this.socket.onclose = null;
			this.socket.onerror = null;
			this.socket.close();
		}
		this.socket = null;
		if (this.socketTimeout) clearTimeout(this.socketTimeout);
		if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
		if (this.pollTimer) clearTimeout(this.pollTimer);
		this.socketTimeout = null;
		this.reconnectTimer = null;
		this.pollTimer = null;
		this.polling = false;
		this.source = 'idle';
	}

	private connectSocket(): void {
		if (!browser || !this.started) return;
		if (this.socket) {
			this.socket.onclose = null;
			this.socket.onerror = null;
			this.socket.close();
			this.socket = null;
		}
		if (this.socketTimeout) clearTimeout(this.socketTimeout);
		this.socketTimeout = null;
		let opened = false;

		try {
			const socket = new WebSocket(WS_URLS[this.wsIndex % WS_URLS.length]);
			this.socket = socket;
			this.socketTimeout = setTimeout(() => {
				if (!opened) socket.close();
			}, 5000);

			socket.onopen = () => {
				if (this.socket !== socket) return;
				opened = true;
				this.source = 'ws';
				if (this.socketTimeout) clearTimeout(this.socketTimeout);
				this.socketTimeout = null;
				void this.refreshHistory();
			};

			socket.onmessage = (event) => {
				if (this.socket !== socket) return;
				try {
					const message = JSON.parse(event.data as string) as BinanceKlineMessage;
					const k = message.k;
					if (!k) return;
					const open = Number(k.o);
					const high = Number(k.h);
					const low = Number(k.l);
					const close = Number(k.c);
					const volume = Number(k.v);
					if (!Number.isFinite(close) || close <= 0) return;
					this.applyCandle({
						time: Math.floor(k.t / 1000),
						open,
						high,
						low,
						close,
						volume: Number.isFinite(volume) ? volume : 0
					});
					this.source = 'ws';
				} catch {
					// Ignore malformed frames.
				}
			};

			socket.onerror = () => {
				socket.close();
			};

			socket.onclose = () => {
				if (this.socketTimeout) clearTimeout(this.socketTimeout);
				this.socketTimeout = null;
				if (this.socket === socket) this.socket = null;
				this.wsIndex += 1;
				if (this.started) {
					this.source = 'offline';
					this.startPolling();
					this.scheduleReconnect();
				}
			};
		} catch {
			this.source = 'offline';
			this.scheduleReconnect();
		}
	}

	private scheduleReconnect(): void {
		if (this.reconnectTimer || !this.started) return;
		this.reconnectTimer = setTimeout(() => {
			this.reconnectTimer = null;
			if (this.started && !this.socket) this.connectSocket();
		}, 3500);
	}

	private startPolling(): void {
		if (this.polling || !this.started) return;
		this.polling = true;
		const loop = async () => {
			if (!this.polling || !this.started) return;
			if (this.source !== 'ws') {
				await this.refreshHistory(220);
			}
			this.pollTimer = setTimeout(loop, POLL_INTERVAL_MS);
		};
		void loop();
	}

	private async refreshHistory(limit = 260): Promise<void> {
		try {
			const response = await fetch(`/api/market?limit=${limit}`, { cache: 'no-store' });
			if (!response.ok) return;
			const data = (await response.json()) as { candles?: Candle[] };
			if (!data.candles?.length) return;
			this.mergeHistory(data.candles);
			if (this.source !== 'ws') this.source = 'poll';
		} catch {
			if (this.source !== 'ws') this.source = 'offline';
		}
	}

	private mergeHistory(incoming: Candle[]): void {
		if (!incoming.length) return;
		const merged = new Map<number, Candle>(); // eslint-disable-line svelte/prefer-svelte-reactivity
		for (const candle of this.candles) merged.set(candle.time, candle);
		for (const candle of incoming) merged.set(candle.time, candle);
		const list = [...merged.values()].sort((a, b) => a.time - b.time).slice(-MAX_CANDLES);
		this.candles = list;
		this.price = list[list.length - 1]?.close ?? this.price;
		this.lastUpdate = Date.now();
	}

	private applyCandle(candle: Candle): void {
		const last = this.candles[this.candles.length - 1];
		if (!last) {
			this.candles = [candle];
		} else if (candle.time === last.time) {
			this.candles = [...this.candles.slice(0, -1), candle];
		} else if (candle.time > last.time) {
			this.candles = [...this.candles.slice(-(MAX_CANDLES - 1)), candle];
		} else {
			return;
		}
		this.price = candle.close;
		this.lastUpdate = Date.now();
	}
}
