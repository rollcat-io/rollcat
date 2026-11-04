import bs58 from 'bs58';
import nacl from 'tweetnacl';
import { describe, expect, it } from 'vitest';

import {
	buildLoginMessage,
	createSessionToken,
	isValidWallet,
	verifySessionToken,
	verifyWalletSignature
} from './auth';

function makeWallet() {
	const keypair = nacl.sign.keyPair();
	return {
		wallet: bs58.encode(keypair.publicKey),
		secretKey: keypair.secretKey
	};
}

function sign(message: string, secretKey: Uint8Array): string {
	return Buffer.from(nacl.sign.detached(new TextEncoder().encode(message), secretKey)).toString(
		'base64'
	);
}

describe('wallet signature auth', () => {
	it('validates a real ed25519 signature and rejects tampering', () => {
		const { wallet, secretKey } = makeWallet();
		const message = buildLoginMessage(
			wallet,
			'nonce-123',
			'rollinu.local',
			1_700_000_000,
			1_700_000_300
		);
		const signature = sign(message, secretKey);

		expect(isValidWallet(wallet)).toBe(true);
		expect(verifyWalletSignature(wallet, message, signature)).toBe(true);
		expect(verifyWalletSignature(wallet, `${message}!`, signature)).toBe(false);
		expect(verifyWalletSignature(wallet, message, Buffer.alloc(64).toString('base64'))).toBe(false);
	});

	it('rejects malformed wallet addresses', () => {
		expect(isValidWallet('not-a-wallet')).toBe(false);
		expect(isValidWallet('')).toBe(false);
	});

	it('binds the login message to the wallet, host, and nonce', () => {
		const message = buildLoginMessage('wallet', 'nonce', 'example.com', 10, 20);
		expect(message).toContain('Wallet: wallet');
		expect(message).toContain('Domain: example.com');
		expect(message).toContain('Nonce: nonce');
	});
});

describe('session tokens', () => {
	const secret = 'test-secret';

	it('round-trips a signed session', async () => {
		const { wallet } = makeWallet();
		const token = await createSessionToken(wallet, secret, 1_000);
		expect(await verifySessionToken(token, secret, 1_001)).toBe(wallet);
	});

	it('rejects expired and tampered tokens', async () => {
		const { wallet } = makeWallet();
		const token = await createSessionToken(wallet, secret, 1_000);
		expect(await verifySessionToken(token, secret, 1_000 + 60 * 60 * 24 * 31)).toBeNull();
		expect(await verifySessionToken(token, 'other-secret', 1_001)).toBeNull();
		expect(await verifySessionToken(`${token}x`, secret, 1_001)).toBeNull();
		expect(await verifySessionToken(undefined, secret, 1_001)).toBeNull();
	});
});
