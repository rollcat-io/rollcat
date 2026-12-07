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
	inviteOpen = $state(false);
	connecting = $state(false);
	error = $state<string | null>(null);
	referralCode = $state('');
	giftCode = $state('');
	wallets = $state.raw<WalletInfo[]>([]);
	walletsReady = $state(false);

	private client: WalletClient | null = null;
	private unsubscribe: (() => void) | null = null;
	private loadingPromise: Promise<void> | null = null;
	private network: PublicConfig['network'] = 'mainnet';

	hydrate(
		session: SessionUser | null,
		isAdmin: boolean,
		network: PublicConfig['network'],
		referralCode = '',
		giftCode = ''
	): void {
		this.session = session;
		this.isAdmin = isAdmin;
		this.network = network;
		if (referralCode) this.referralCode = referralCode;
		if (giftCode) this.giftCode = giftCode;
	}

	get needsWallet(): boolean {
		return Boolean(this.session && !this.session.wallet);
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
		if (!this.session?.registered) return;
		this.profileOpen = true;
	}

	closeProfile(): void {
		this.profileOpen = false;
	}

	openInvite(): void {
		if (!this.session?.registered) return;
		this.inviteOpen = true;
		this.profileOpen = false;
	}

	closeInvite(): void {
		this.inviteOpen = false;
	}

	applyProfile(user: SessionUser): void {
		this.session = user;
		this.profileOpen = false;
	}

	/** Used after the first deposit turns a wallet session into a real account. */
	applySession(user: SessionUser): void {
		this.session = user;
	}

	/** Creates a walletless account so a gift invite can be tested immediately. */
	async continueAsGuest(): Promise<boolean> {
		if (this.connecting) return false;
		this.connecting = true;
		this.error = null;
		try {
			const response = await fetch('/api/auth/guest', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					referralCode: this.referralCode.trim() || null,
					giftCode: this.giftCode.trim() || null
				})
			});
			const payload = (await response.json()) as {
				user?: SessionUser;
				isAdmin?: boolean;
				error?: string;
			};
			if (!response.ok || !payload.user) {
				throw new Error(payload.error ?? 'Could not start a guest session');
			}
			this.session = payload.user;
			this.isAdmin = Boolean(payload.isAdmin);
			this.modalOpen = false;
			return true;
		} catch (error) {
			this.error = error instanceof Error ? error.message : 'Could not start a guest session';
			return false;
		} finally {
			this.connecting = false;
		}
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
			const result = await loginWithWallet(client, wallet, {
				link: this.needsWallet,
				referralCode: this.referralCode.trim() || undefined,
				giftCode: this.giftCode.trim() || undefined
			});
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

	updateBalance(balanceUnits: number, solBalanceUnits?: number, catBalanceUnits?: number): void {
		if (!this.session) return;
		this.session = {
			...this.session,
			balanceUnits,
			solBalanceUnits: solBalanceUnits ?? this.session.solBalanceUnits,
			catBalanceUnits: catBalanceUnits ?? this.session.catBalanceUnits
		};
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
