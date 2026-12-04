import { browser } from '$app/env';
import { GRAPHQL_WS_URL } from '$app/env/public';
import type { Candle } from './types';

const CANDLE_SUBSCRIPTION = `
	subscription MarketCandles {
		candles {
			time
			open
			high
			low
			close
			volume
		}
	}
`;
const OPERATION_ID = 'market-candles';
const SUBPROTOCOL = 'graphql-transport-ws';
const CONNECT_TIMEOUT_MS = 5000;
const RECONNECT_DELAY_MS = 3500;
const KEEPALIVE_MS = 20000;

export interface MarketSocketHandlers {
	onOpen: () => void;
	onCandle: (candle: Candle) => void;
	onDown: () => void;
}

interface ServerMessage {
	type?: string;
	id?: string;
	payload?: {
		data?: { candles?: Candle } | null;
		errors?: { message?: string }[];
	};
}

/** Same-origin by default; set `GRAPHQL_WS_URL` when the API lives elsewhere. */
function subscriptionUrl(): string {
	const explicit = GRAPHQL_WS_URL.trim();
	if (explicit) return explicit;
	const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
	return `${protocol}//${location.host}/graphql/ws`;
}

/**
 * Minimal `graphql-transport-ws` client for the server's candle subscription.
 * It is the only live price source in the browser; Binance is never contacted
 * directly.
 */
export class MarketSocket {
	private socket: WebSocket | null = null;
	private connectTimeout: ReturnType<typeof setTimeout> | null = null;
	private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
	private keepaliveTimer: ReturnType<typeof setInterval> | null = null;
	private active = false;

	constructor(private handlers: MarketSocketHandlers) {}

	connect(): void {
		if (!browser) return;
		this.active = true;
		this.closeSocket();
		if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
		this.reconnectTimer = null;

		let socket: WebSocket;
		try {
			socket = new WebSocket(subscriptionUrl(), SUBPROTOCOL);
		} catch {
			this.down();
			return;
		}
		this.socket = socket;
		this.connectTimeout = setTimeout(() => {
			if (this.socket === socket) socket.close();
		}, CONNECT_TIMEOUT_MS);

		socket.onopen = () => {
			if (this.socket !== socket) return;
			socket.send(JSON.stringify({ type: 'connection_init' }));
		};

		socket.onmessage = (event) => {
			if (this.socket !== socket) return;
			this.handleMessage(event.data);
		};

		socket.onerror = () => {
			if (this.socket === socket) socket.close();
		};

		socket.onclose = () => {
			if (this.socket !== socket) return;
			this.socket = null;
			this.clearConnectTimeout();
			this.clearKeepalive();
			if (!this.active) return;
			this.down();
		};
	}

	close(): void {
		this.active = false;
		if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
		this.reconnectTimer = null;
		this.closeSocket();
	}

	private handleMessage(raw: unknown): void {
		let message: ServerMessage;
		try {
			message = JSON.parse(String(raw)) as ServerMessage;
		} catch {
			return;
		}

		switch (message.type) {
			case 'connection_ack':
				this.clearConnectTimeout();
				this.send({
					id: OPERATION_ID,
					type: 'subscribe',
					payload: { query: CANDLE_SUBSCRIPTION }
				});
				this.startKeepalive();
				this.handlers.onOpen();
				break;
			case 'next': {
				const candle = message.payload?.data?.candles;
				if (candle) this.handlers.onCandle(candle);
				break;
			}
			case 'ping':
				this.send({ type: 'pong' });
				break;
			case 'error':
			case 'complete':
				this.closeSocket();
				if (this.active) this.down();
				break;
		}
	}

	private send(message: Record<string, unknown>): void {
		const socket = this.socket;
		if (!socket || socket.readyState !== WebSocket.OPEN) return;
		socket.send(JSON.stringify(message));
	}

	private down(): void {
		this.handlers.onDown();
		this.scheduleReconnect();
	}

	private scheduleReconnect(): void {
		if (this.reconnectTimer || !this.active) return;
		this.reconnectTimer = setTimeout(() => {
			this.reconnectTimer = null;
			if (this.active && !this.socket) this.connect();
		}, RECONNECT_DELAY_MS);
	}

	private startKeepalive(): void {
		this.clearKeepalive();
		this.keepaliveTimer = setInterval(() => this.send({ type: 'ping' }), KEEPALIVE_MS);
	}

	private clearKeepalive(): void {
		if (this.keepaliveTimer) clearInterval(this.keepaliveTimer);
		this.keepaliveTimer = null;
	}

	private clearConnectTimeout(): void {
		if (this.connectTimeout) clearTimeout(this.connectTimeout);
		this.connectTimeout = null;
	}

	private closeSocket(): void {
		const socket = this.socket;
		this.socket = null;
		this.clearConnectTimeout();
		this.clearKeepalive();
		if (!socket) return;
		socket.onopen = null;
		socket.onmessage = null;
		socket.onerror = null;
		socket.onclose = null;
		try {
			socket.close();
		} catch {
			// Already closed.
		}
	}
}
