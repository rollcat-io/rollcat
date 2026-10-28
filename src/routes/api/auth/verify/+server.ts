import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { ApiError, apiError, readJson, requireString } from '#lib/server/api';
import {
	SESSION_COOKIE,
	consumeNonce,
	createSessionToken,
	isValidWallet,
	sessionCookieOptions,
	verifyWalletSignature
} from '#lib/server/auth';
import { getServerConfig } from '#lib/server/config';
import { getDb, getOrCreateUser, toSessionUser } from '#lib/server/db';

export const POST: RequestHandler = async ({ request, platform, cookies, url }) => {
	try {
		const body = await readJson<{ wallet?: string; nonce?: string; signature?: string }>(request);
		const wallet = requireString(body.wallet, 'Wallet', 64);
		const nonce = requireString(body.nonce, 'Nonce', 128);
		const signature = requireString(body.signature, 'Signature', 256);
		if (!isValidWallet(wallet)) throw new ApiError(400, 'Invalid Solana wallet address');

		const db = getDb(platform);
		const message = await consumeNonce(db, nonce, wallet);
		if (!message) throw new ApiError(401, 'Login challenge expired. Try again.');

		if (!verifyWalletSignature(wallet, message, signature)) {
			throw new ApiError(401, 'Wallet signature verification failed');
		}

		const config = getServerConfig(platform);
		const user = await getOrCreateUser(db, wallet);
		const token = await createSessionToken(wallet, config.authSecret);
		cookies.set(SESSION_COOKIE, token, sessionCookieOptions(url.protocol === 'https:'));

		return json(
			{
				user: toSessionUser(user),
				isAdmin: Boolean(config.adminWallet) && wallet === config.adminWallet,
				serverNow: Date.now()
			},
			{ headers: { 'cache-control': 'no-store' } }
		);
	} catch (error) {
		return apiError(error);
	}
};
