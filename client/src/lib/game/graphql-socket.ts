import { browser } from '$app/env';
import { GRAPHQL_WS_URL } from '$app/env/public';

const SUBPROTOCOL = 'graphql-transport-ws';
const CONNECT_TIMEOUT_MS = 5000;
const RECONNECT_DELAY_MS = 3500;
const KEEPALIVE_MS = 20000;

export interface SocketStatusHandlers {
	onOpen?: () => void;
	onDown?: () => void;
}

export interface SubscriptionOptions<T> {
	id: string;
	query: string;
	/** Top-level field returned by the subscription, e.g. `candles`. */
	field: string;
	variables?: Record<string, unknown>;
	/** Resubscribe after an operation-level error. Defaults to true. */
	retry?: boolean;
	onData: (value: T) => void;
	onError?: () => void;
	onComplete?: () => void;
}

interface InternalOperation {
	query: string;
	field: string;
	variables?: Record<string, unknown>;
	retry: boolean;
	onData: (value: unknown) => void;
	onError?: () => void;
	onComplete?: () => void;
}

interface ServerMessage {
	type?: string;
	id?: string;
	payload?: {
		data?: Record<string, unknown> | null;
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
 * Minimal `graphql-transport-ws` client. One connection carries every live
 * subscription the page needs, and reconnects resubscribe automatically.
 */
export class GraphQLSocket {
	private socket: WebSocket | null = null;
	private connectTimeout: ReturnType<typeof setTimeout> | null = null;
	private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
	private keepaliveTimer: ReturnType<typeof setInterval> | null = null;
	private active = false;
	private acknowledged = false;
	private operations = new Map<string, InternalOperation>();
	private statusHandlers = new Set<SocketStatusHandlers>();

	connect(): void {
		if (!browser) return;
		this.active = true;
		if (this.socket || this.reconnectTimer) return;
		this.open();
	}

	subscribe<T>(options: SubscriptionOptions<T>): void {
		const existed = this.operations.has(options.id);
		this.operations.set(options.id, {
			query: options.query,
			field: options.field,
			variables: options.variables,
			retry: options.retry ?? true,
			onData: options.onData as (value: unknown) => void,
			onError: options.onError,
			onComplete: options.onComplete
		});
		if (!this.active) this.connect();
		else if (!existed && this.acknowledged) this.sendSubscribe(options.id);
	}

	unsubscribe(id: string): void {
		if (!this.operations.delete(id)) return;
		if (this.acknowledged) this.send({ id, type: 'complete' });
	}

	onStatus(handlers: SocketStatusHandlers): () => void {
		this.statusHandlers.add(handlers);
		return () => {
			this.statusHandlers.delete(handlers);
		};
	}

	close(): void {
		this.active = false;
		this.operations.clear();
		if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
		this.reconnectTimer = null;
		this.closeSocket();
	}

	private open(): void {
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
			this.acknowledged = false;
			this.clearConnectTimeout();
			this.clearKeepalive();
			if (!this.active) return;
			this.down();
		};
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
				this.acknowledged = true;
				this.clearConnectTimeout();
				for (const id of this.operations.keys()) this.sendSubscribe(id);
				this.startKeepalive();
				this.notifyOpen();
				break;
			case 'next': {
				if (!message.id) break;
				const operation = this.operations.get(message.id);
				const data = message.payload?.data;
				if (!operation || !data) break;
				const value = data[operation.field];
				if (value !== undefined) operation.onData(value);
				break;
			}
			case 'ping':
				this.send({ type: 'pong' });
				break;
			case 'complete': {
				if (!message.id) break;
				const operation = this.operations.get(message.id);
				if (!operation) break;
				if (operation.retry) {
					// Persistent streams should not complete; reconnect and resubscribe.
					this.closeSocket();
					if (this.active) this.down();
				} else {
					this.operations.delete(message.id);
					operation.onComplete?.();
				}
				break;
			}
			case 'error': {
				if (message.id) {
					const operation = this.operations.get(message.id);
					operation?.onError?.();
					if (operation && !operation.retry) this.operations.delete(message.id);
				}
				// Reconnect and resubscribe the operations that can retry.
				this.closeSocket();
				if (this.active) this.down();
				break;
			}
		}
	}

	private sendSubscribe(id: string): void {
		const operation = this.operations.get(id);
		if (!operation) return;
		const payload: Record<string, unknown> = { query: operation.query };
		if (operation.variables) payload.variables = operation.variables;
		this.send({ id, type: 'subscribe', payload });
	}

	private send(message: Record<string, unknown>): void {
		const socket = this.socket;
		if (!socket || socket.readyState !== WebSocket.OPEN) return;
		socket.send(JSON.stringify(message));
	}

	private down(): void {
		this.notifyDown();
		this.scheduleReconnect();
	}

	private scheduleReconnect(): void {
		if (this.reconnectTimer || !this.active) return;
		this.reconnectTimer = setTimeout(() => {
			this.reconnectTimer = null;
			this.connect();
		}, RECONNECT_DELAY_MS);
	}

	private notifyOpen(): void {
		for (const handlers of this.statusHandlers) handlers.onOpen?.();
	}

	private notifyDown(): void {
		for (const handlers of this.statusHandlers) handlers.onDown?.();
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
		this.acknowledged = false;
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
