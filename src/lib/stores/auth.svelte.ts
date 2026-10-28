import { browser } from '$app/env';
import type { BaseMessageSignerWalletAdapter } from '@solana/wallet-adapter-base';
import type { SessionUser } from '#lib/game/types';

export interface AdapterMeta {
	name: string;
	icon: string;
	url: string;
	readyState: string;
}

function bytesToBase64(bytes: Uint8Array): string {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary);
}

function friendlyWalletError(error: unknown): string {
	const candidate = error as { message?: string; error?: { message?: string } };
	const message = candidate?.error?.message ?? candidate?.message ?? 'Wallet connection failed';
	if (/reject|cancel|denied/i.test(message)) return 'Signature request cancelled';
	return message.slice(0, 180);
}

export class AuthStore {
	session = $state<SessionUser | null>(null);
	isAdmin = $state(false);
	modalOpen = $state(false);
	connecting = $state(false);
	error = $state<string | null>(null);
	available = $state<AdapterMeta[]>([]);
	adaptersReady = $state(false);

	private adapters = new Map<string, BaseMessageSignerWalletAdapter>(); // eslint-disable-line svelte/prefer-svelte-reactivity
	private loadingPromise: Promise<void> | null = null;

	hydrate(session: SessionUser | null, isAdmin: boolean): void {
		this.session = session;
		this.isAdmin = isAdmin;
	}

	async initAdapters(): Promise<void> {
		if (!browser || this.adaptersReady) return;
		if (this.loadingPromise) return this.loadingPromise;

		this.loadingPromise = (async () => {
			try {
				const [phantomModule, solflareModule] = await Promise.all([
					import('@solana/wallet-adapter-phantom'),
					import('@solana/wallet-adapter-solflare')
				]);
				const instances: BaseMessageSignerWalletAdapter[] = [
					new phantomModule.PhantomWalletAdapter() as unknown as BaseMessageSignerWalletAdapter,
					new solflareModule.SolflareWalletAdapter() as unknown as BaseMessageSignerWalletAdapter
				];
				const order: Record<string, number> = {
					Installed: 0,
					Loadable: 1,
					NotDetected: 2,
					Unsupported: 3
				};
				this.adapters.clear();
				for (const adapter of instances) {
					if (adapter.readyState === 'Unsupported') continue;
					this.adapters.set(adapter.name, adapter);
				}
				this.available = [...this.adapters.values()]
					.sort((a, b) => (order[a.readyState] ?? 9) - (order[b.readyState] ?? 9))
					.map((adapter) => ({
						name: adapter.name,
						icon: adapter.icon,
						url: adapter.url,
						readyState: adapter.readyState
					}));
				this.adaptersReady = true;
			} catch (error) {
				console.error(error);
				this.error = 'Could not load Solana wallets';
			}
		})();

		return this.loadingPromise;
	}

	openModal(): void {
		this.error = null;
		this.modalOpen = true;
		void this.initAdapters();
	}

	closeModal(): void {
		this.modalOpen = false;
		this.error = null;
	}

	/**
	 * Connects and authenticates in one gesture. Safe points: the message is
	 * generated server-side, one-time use, and never creates a transaction.
	 */
	async connectWallet(name: string): Promise<boolean> {
		if (this.connecting) return false;
		const adapter = this.adapters.get(name);
		if (!adapter) {
			this.error = 'Wallet not available';
			return false;
		}

		this.connecting = true;
		this.error = null;
		try {
			await adapter.connect();
			const publicKey = adapter.publicKey;
			if (!publicKey) throw new Error('Wallet did not share a public key');
			const wallet = publicKey.toBase58();

			const nonceResponse = await fetch('/api/auth/nonce', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ wallet })
			});
			const challenge = (await nonceResponse.json()) as {
				nonce?: string;
				message?: string;
				error?: string;
			};
			if (!nonceResponse.ok || !challenge.nonce || !challenge.message) {
				throw new Error(challenge.error ?? 'Could not start login');
			}

			const signatureBytes = await adapter.signMessage(new TextEncoder().encode(challenge.message));
			const verifyResponse = await fetch('/api/auth/verify', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					wallet,
					nonce: challenge.nonce,
					signature: bytesToBase64(signatureBytes)
				})
			});
			const verified = (await verifyResponse.json()) as {
				user?: SessionUser;
				isAdmin?: boolean;
				error?: string;
			};
			if (!verifyResponse.ok || !verified.user) {
				throw new Error(verified.error ?? 'Login failed');
			}

			this.session = verified.user;
			this.isAdmin = Boolean(verified.isAdmin);
			this.modalOpen = false;
			this.error = null;
			return true;
		} catch (error) {
			this.error = friendlyWalletError(error);
			await adapter.disconnect().catch(() => undefined);
			return false;
		} finally {
			this.connecting = false;
		}
	}

	updateBalance(balanceLamports: number): void {
		if (!this.session) return;
		this.session = { ...this.session, balanceLamports };
	}

	getSigningAdapter(): BaseMessageSignerWalletAdapter | null {
		if (!this.session) return null;
		for (const adapter of this.adapters.values()) {
			if (
				adapter.connected &&
				adapter.publicKey &&
				adapter.publicKey.toBase58() === this.session.wallet
			) {
				return adapter;
			}
		}
		return null;
	}

	async logout(): Promise<void> {
		await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
		for (const adapter of this.adapters.values()) {
			if (adapter.connected) await adapter.disconnect().catch(() => undefined);
		}
		this.session = null;
		this.isAdmin = false;
		this.error = null;
	}
}
