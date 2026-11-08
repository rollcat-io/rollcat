import type { RequestHandler } from './$types';

import { TOKEN_COOKIE, sessionCookieOptions } from '#lib/server/auth';
import { noStore } from '#lib/server/http';

export const POST: RequestHandler = async ({ cookies, url }) => {
	cookies.delete(TOKEN_COOKIE, sessionCookieOptions(url.protocol === 'https:'));
	return noStore({ ok: true });
};
