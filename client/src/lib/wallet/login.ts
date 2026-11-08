import type { SessionUser } from '#lib/game/types';

import { bytesToBase64, type WalletClient, type WalletInfo } from './client';

export interface WalletLoginResult {
	user: SessionUser;
	isAdmin: boolean;
}

/** Connects a wallet and authenticates it with a server-issued message. */
export async function loginWithWallet(
	client: WalletClient,
	wallet: WalletInfo
): Promise<WalletLoginResult> {
	await client.wallet.connect(wallet);
	const address = client.wallet.getState().connected?.account.address;
	if (!address) throw new Error('Wallet did not share a public key');

	const nonceResponse = await fetch('/api/auth/nonce', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ wallet: address })
	});
	const challenge = (await nonceResponse.json()) as {
		nonce?: string;
		message?: string;
		error?: string;
	};
	if (!nonceResponse.ok || !challenge.nonce || !challenge.message) {
		throw new Error(challenge.error ?? 'Could not start login');
	}

	const signatureBytes = await client.wallet.signMessage(
		new TextEncoder().encode(challenge.message)
	);
	const verifyResponse = await fetch('/api/auth/verify', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			wallet: address,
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

	return { user: verified.user, isAdmin: Boolean(verified.isAdmin) };
}
