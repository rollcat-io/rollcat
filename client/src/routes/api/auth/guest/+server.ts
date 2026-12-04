import type { RequestHandler } from './$types';

import { GUEST_MUTATION } from '#lib/api/documents';
import type { AuthPayloadDto } from '#lib/api/dto';
import { mapSessionUser } from '#lib/api/mappers';
import { TOKEN_COOKIE, sessionCookieOptions } from '#lib/server/auth';
import { serverGql } from '#lib/server/backend';
import { errorMessage, errorStatus, noStore, readJson } from '#lib/server/http';

export const POST: RequestHandler = async ({ request, cookies, url }) => {
	const body = await readJson<{ referralCode?: string }>(request);
	const referralCode = body?.referralCode?.trim() || null;

	try {
		const data = await serverGql<{ guest: AuthPayloadDto }>(GUEST_MUTATION, { referralCode }, null);
		cookies.set(TOKEN_COOKIE, data.guest.token, sessionCookieOptions(url.protocol === 'https:'));
		return noStore({
			user: mapSessionUser(data.guest.user),
			isAdmin: data.guest.isAdmin
		});
	} catch (error) {
		return noStore(
			{ error: errorMessage(error, 'Could not start a guest session') },
			errorStatus(error)
		);
	}
};
