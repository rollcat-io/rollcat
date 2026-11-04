import { nowSec } from '#lib/game/time';

import { base64UrlDecode, base64UrlEncode, encoder, hmacKey } from './crypto';
import { isValidWallet } from './wallet';

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
export const SESSION_COOKIE = 'roll_inu_session';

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
