import type { Handle } from '@sveltejs/kit/hooks';

import { SESSION_COOKIE, sessionCookieOptions, verifySessionToken } from '#lib/server/auth';
import { getServerConfig } from '#lib/server/config';
import { ensureSchema, getDb, getOrCreateUser, getUserByWallet } from '#lib/server/db';

export const handle: Handle = async ({ event, resolve }) => {
	const db = getDb(event.platform);
	await ensureSchema(db);

	const config = getServerConfig(event.platform);
	const token = event.cookies.get(SESSION_COOKIE);
	const wallet = await verifySessionToken(token, config.authSecret);

	event.locals.isAdmin = false;
	if (wallet) {
		const user = (await getUserByWallet(db, wallet)) ?? (await getOrCreateUser(db, wallet));
		event.locals.user = user;
		event.locals.wallet = wallet;
		event.locals.isAdmin = Boolean(config.adminWallet) && wallet === config.adminWallet;
	} else if (token) {
		event.cookies.delete(SESSION_COOKIE, sessionCookieOptions(event.url.protocol === 'https:'));
	}

	const response = await resolve(event);
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('x-frame-options', 'DENY');
	response.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
	response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
	return response;
};
