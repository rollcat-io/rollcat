import bs58 from 'bs58';
import nacl from 'tweetnacl';

import { nowSec } from '#lib/game/time';
import type { Db } from './db';

const encoder = new TextEncoder();
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const NONCE_TTL_SECONDS = 60 * 5;
export const SESSION_COOKIE = 'upupgo_session';

const keyCache = new Map<string, Promise<CryptoKey>>();

function base64UrlEncode(bytes: Uint8Array): string {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(value: string): Uint8Array {
	const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
	const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
	const binary = atob(padded);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

function decodeSignature(value: string): Uint8Array {
	const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
	const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
	const binary = atob(padded);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

function hmacKey(secret: string): Promise<CryptoKey> {
	let key = keyCache.get(secret);
	if (!key) {
		key = crypto.subtle.importKey(
			'raw',
			encoder.encode(secret),
			{ name: 'HMAC', hash: 'SHA-256' },
			false,
			['sign', 'verify']
		);
		keyCache.set(secret, key);
	}
	return key;
}

export function isValidWallet(wallet: string): boolean {
	try {
		return bs58.decode(wallet).length === 32;
	} catch {
		return false;
	}
}

export function verifyWalletSignature(
	wallet: string,
	message: string,
	signatureBase64: string
): boolean {
	try {
		if (!isValidWallet(wallet)) return false;
		const signature = decodeSignature(signatureBase64);
		if (signature.length !== nacl.sign.signatureLength) return false;
		return nacl.sign.detached.verify(encoder.encode(message), signature, bs58.decode(wallet));
	} catch {
		return false;
	}
}

export async function createSessionToken(
	wallet: string,
	secret: string,
	now = nowSec()
): Promise<string> {
	const payload = base64UrlEncode(
		encoder.encode(JSON.stringify({ w: wallet, e: now + SESSION_TTL_SECONDS }))
	);
	const signature = await crypto.subtle.sign(
		'HMAC',
		await hmacKey(secret),
		encoder.encode(payload)
	);
	return `${payload}.${base64UrlEncode(new Uint8Array(signature))}`;
}

export async function verifySessionToken(
	token: string | undefined,
	secret: string,
	now = nowSec()
): Promise<string | null> {
	if (!token) return null;
	const [payload, signature] = token.split('.');
	if (!payload || !signature) return null;
	try {
		const signatureBytes = base64UrlDecode(signature);
		const valid = await crypto.subtle.verify(
			'HMAC',
			await hmacKey(secret),
			signatureBytes.buffer as ArrayBuffer,
			encoder.encode(payload)
		);
		if (!valid) return null;
		const data = JSON.parse(new TextDecoder().decode(base64UrlDecode(payload))) as {
			w?: unknown;
			e?: unknown;
		};
		if (typeof data.w !== 'string' || !isValidWallet(data.w)) return null;
		if (typeof data.e !== 'number' || data.e <= now) return null;
		return data.w;
	} catch {
		return null;
	}
}

export function sessionCookieOptions(secure: boolean) {
	return {
		path: '/',
		httpOnly: true,
		sameSite: 'lax' as const,
		secure,
		maxAge: SESSION_TTL_SECONDS
	};
}

export function buildLoginMessage(
	wallet: string,
	nonce: string,
	host: string,
	issuedAt: number,
	expiresAt: number
): string {
	return [
		'UPUPGO - SIGN IN',
		'',
		`Wallet: ${wallet}`,
		`Domain: ${host}`,
		`Nonce: ${nonce}`,
		`Issued At: ${new Date(issuedAt * 1000).toISOString()}`,
		`Expires At: ${new Date(expiresAt * 1000).toISOString()}`,
		'',
		'Signing proves you own this wallet. It will not create a transaction or cost any fees.'
	].join('\n');
}

export async function createNonce(
	db: Db,
	wallet: string,
	host: string
): Promise<{ nonce: string; message: string; expiresAt: number }> {
	const nonceBytes = new Uint8Array(24);
	crypto.getRandomValues(nonceBytes);
	const nonce = base64UrlEncode(nonceBytes);
	const issuedAt = nowSec();
	const expiresAt = issuedAt + NONCE_TTL_SECONDS;
	const message = buildLoginMessage(wallet, nonce, host, issuedAt, expiresAt);

	db.transaction(() => {
		db.prepare<[string, number], unknown>(
			'DELETE FROM nonces WHERE wallet = ? AND (used = 1 OR expires_at < ?)'
		).run(wallet, issuedAt - 3600);
		db.prepare<[string, string, string, number, number], unknown>(
			'INSERT INTO nonces (nonce, wallet, message, expires_at, used, created_at) VALUES (?, ?, ?, ?, 0, ?)'
		).run(nonce, wallet, message, expiresAt, issuedAt);
	})();

	return { nonce, message, expiresAt };
}

/**
 * One-time use: a nonce is burned before its signature is checked. A failed
 * signature therefore requires a fresh nonce.
 */
export async function consumeNonce(db: Db, nonce: string, wallet: string): Promise<string | null> {
	const row = db
		.prepare<[string, string], { message: string; expires_at: number; used: number }>(
			'SELECT message, expires_at, used FROM nonces WHERE nonce = ? AND wallet = ?'
		)
		.get(nonce, wallet);
	if (!row || row.used || row.expires_at <= nowSec()) return null;

	const result = db
		.prepare<[string, number], unknown>(
			'UPDATE nonces SET used = 1 WHERE nonce = ? AND used = 0 AND expires_at > ?'
		)
		.run(nonce, nowSec());
	if (result.changes === 0) return null;
	return row.message;
}
