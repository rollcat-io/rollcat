import { browser } from '$app/env';
import type { WalletSigner } from '@solana/kit-plugin-wallet';
import type { PublicConfig, SessionUser } from '#lib/game/types';

import {
	createWalletClient,
	friendlyWalletError,
	type WalletClient,
	type WalletInfo
} from '#lib/wallet/client';
import { loginWithWallet } from '#lib/wallet/login';

export type { WalletInfo } from '#lib/wallet/client';

export class AuthStore {
	session = $state<SessionUser | null>(null);
	isAdmin = $state(false);
	modalOpen = $state(false);
	profileOpen = $state(false);
	connecting = $state(false);
	error = $state<string | null>(null);
	wallets = $state.raw<WalletInfo[]>([]);
	walletsReady = $state(false);

	private client: WalletClient | null = null;
	private unsubscribe: (() => void) | null = null;
	private loadingPromise: Promise<void> | null = null;
	private network: PublicConfig['network'] = 'mainnet';

	hydrate(session: SessionUser | null, isAdmin: boolean, network: PublicConfig['network']): void {
		this.session = session;
		this.isAdmin = isAdmin;
		this.network = network;
	}

	async initWallets(): Promise<void> {
		if (!browser || this.client) return;
		if (this.loadingPromise) return this.loadingPromise;

		this.loadingPromise = (async () => {
			try {
				const client = await createWalletClient(this.network);
				this.client = client;
				this.syncWallets();
				this.unsubscribe = client.wallet.subscribe(() => this.syncWallets());
				this.walletsReady = true;
			} catch (error) {
				console.error(error);
				this.error = 'Could not load Solana wallets';
				this.loadingPromise = null;
			}
		})();

		return this.loadingPromise;
	}

	destroy(): void {
		this.unsubscribe?.();
		this.unsubscribe = null;
	}

	openModal(): void {
		this.error = null;
		this.modalOpen = true;
		void this.initWallets();
	}

	closeModal(): void {
		this.modalOpen = false;
		this.error = null;
	}

	openProfile(): void {
		if (!this.session) return;
		this.profileOpen = true;
	}

	closeProfile(): void {
		this.profileOpen = false;
	}

	applyProfile(user: SessionUser): void {
		this.session = user;
		this.profileOpen = false;
	}

	/**
	 * Connects and authenticates in one gesture. Safe points: the message is
	 * generated server-side, one-time use, and never creates a transaction.
	 */
	async connectWallet(wallet: WalletInfo): Promise<boolean> {
		if (this.connecting) return false;
		const client = this.client;
		if (!client) {
			this.error = 'Wallets are still loading';
			return false;
		}

		this.connecting = true;
		this.error = null;
		try {
			const result = await loginWithWallet(client, wallet);
			this.session = result.user;
			this.isAdmin = result.isAdmin;
			this.modalOpen = false;
			return true;
		} catch (error) {
			this.error = friendlyWalletError(error);
			await client.wallet.disconnect(wallet).catch(() => undefined);
			return false;
		} finally {
			this.connecting = false;
		}
	}

	updateBalance(balanceUnits: number): void {
		if (!this.session) return;
		this.session = { ...this.session, balanceUnits };
	}

	/** The connected wallet's signer, when it matches the authenticated session. */
	getSigningSigner(): WalletSigner | null {
		if (!this.session) return null;
		const connected = this.client?.wallet.getState().connected;
		if (!connected?.signer) return null;
		return connected.account.address === this.session.wallet ? connected.signer : null;
	}

	async logout(): Promise<void> {
		await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
		await this.client?.wallet.disconnect().catch(() => undefined);
		this.session = null;
		this.isAdmin = false;
		this.error = null;
	}

	private syncWallets(): void {
		this.wallets = [...(this.client?.wallet.getState().wallets ?? [])];
	}
}
