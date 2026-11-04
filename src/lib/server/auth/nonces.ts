import { nowSec } from '#lib/game/time';

import type { Db } from '../db';
import { base64UrlEncode } from './crypto';
import { buildLoginMessage } from './wallet';

const NONCE_TTL_SECONDS = 60 * 5;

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
