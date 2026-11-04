import { browser } from '$app/env';
import type { Candle } from './types';
import { candleFromKline, type BinanceKlineMessage } from './candles';

const WS_URLS = [
	'wss://data-stream.binance.vision/ws/solusdt@kline_1s',
	'wss://stream.binance.com:9443/ws/solusdt@kline_1s'
];
const SOCKET_TIMEOUT_MS = 5000;
const RECONNECT_DELAY_MS = 3500;

export interface BinanceSocketHandlers {
	onOpen: () => void;
	onCandle: (candle: Candle) => void;
	onDown: () => void;
}

/** Thin self-healing websocket wrapper around Binance's 1s kline stream. */
export class BinanceSocket {
	private socket: WebSocket | null = null;
	private socketTimeout: ReturnType<typeof setTimeout> | null = null;
	private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
	private wsIndex = 0;
	private active = false;

	constructor(private handlers: BinanceSocketHandlers) {}

	connect(): void {
		if (!browser) return;
		this.active = true;
		if (this.socket) {
			this.socket.onclose = null;
			this.socket.onerror = null;
			this.socket.close();
			this.socket = null;
		}
		this.clearSocketTimeout();
		let opened = false;

		try {
			const socket = new WebSocket(WS_URLS[this.wsIndex % WS_URLS.length]);
			this.socket = socket;
			this.socketTimeout = setTimeout(() => {
				if (!opened) socket.close();
			}, SOCKET_TIMEOUT_MS);

			socket.onopen = () => {
				if (this.socket !== socket) return;
				opened = true;
				this.clearSocketTimeout();
				this.handlers.onOpen();
			};

			socket.onmessage = (event) => {
				if (this.socket !== socket) return;
				try {
					const candle = candleFromKline(JSON.parse(event.data as string) as BinanceKlineMessage);
					if (candle) this.handlers.onCandle(candle);
				} catch {
					// Ignore malformed frames.
				}
			};

			socket.onerror = () => socket.close();

			socket.onclose = () => {
				this.clearSocketTimeout();
				if (this.socket === socket) this.socket = null;
				this.wsIndex += 1;
				if (!this.active) return;
				this.handlers.onDown();
				this.scheduleReconnect();
			};
		} catch {
			this.handlers.onDown();
			this.scheduleReconnect();
		}
	}

	close(): void {
		this.active = false;
		if (this.socket) {
			this.socket.onclose = null;
			this.socket.onerror = null;
			this.socket.close();
		}
		this.socket = null;
		this.clearSocketTimeout();
		if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
		this.reconnectTimer = null;
	}

	private scheduleReconnect(): void {
		if (this.reconnectTimer || !this.active) return;
		this.reconnectTimer = setTimeout(() => {
			this.reconnectTimer = null;
			if (this.active && !this.socket) this.connect();
		}, RECONNECT_DELAY_MS);
	}

	private clearSocketTimeout(): void {
		if (this.socketTimeout) clearTimeout(this.socketTimeout);
		this.socketTimeout = null;
	}
}
