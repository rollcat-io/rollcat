import { browser } from '$app/env';
import type { BaseMessageSignerWalletAdapter } from '@solana/wallet-adapter-base';
import type { SessionUser } from '#lib/game/types';

import { friendlyWalletError, loadAdapters, type AdapterMeta } from '#lib/wallet/adapters';
import { loginWithWallet } from '#lib/wallet/login';

export type { AdapterMeta } from '#lib/wallet/adapters';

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
				const loaded = await loadAdapters();
				this.adapters = loaded.adapters;
				this.available = loaded.available;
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
			const result = await loginWithWallet(adapter);
			this.session = result.user;
			this.isAdmin = result.isAdmin;
			this.modalOpen = false;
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
