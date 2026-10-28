import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { SESSION_COOKIE, sessionCookieOptions } from '#lib/server/auth';

export const POST: RequestHandler = async ({ cookies, url }) => {
	cookies.delete(SESSION_COOKIE, sessionCookieOptions(url.protocol === 'https:'));
	return json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
};
