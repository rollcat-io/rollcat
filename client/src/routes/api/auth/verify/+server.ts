import type { RequestHandler } from './$types';

import { LOGIN_MUTATION } from '#lib/api/documents';
import type { AuthPayloadDto } from '#lib/api/dto';
import { mapSessionUser } from '#lib/api/mappers';
import { TOKEN_COOKIE, sessionCookieOptions } from '#lib/server/auth';
import { serverGql } from '#lib/server/backend';
import { errorMessage, errorStatus, noStore, readJson } from '#lib/server/http';

export const POST: RequestHandler = async ({ request, cookies }) => {
	const body = await readJson<{
		wallet?: string;
		nonce?: string;
		signature?: string;
		referralCode?: string;
		giftCode?: string;
	}>(request);
	const wallet = body?.wallet?.trim();
	const nonce = body?.nonce?.trim();
	const signature = body?.signature?.trim();
	const referralCode = body?.referralCode?.trim() || null;
	const giftCode = body?.giftCode?.trim() || null;

	if (!wallet || !nonce || !signature) {
		return noStore({ error: 'Wallet, nonce, and signature are required' }, 400);
	}

	try {
		const data = await serverGql<{ login: AuthPayloadDto }>(
			LOGIN_MUTATION,
			{ wallet, nonce, signature, referralCode, giftCode },
			null
		);
		cookies.set(TOKEN_COOKIE, data.login.token, sessionCookieOptions());
		return noStore({
			user: mapSessionUser(data.login.user),
			isAdmin: data.login.isAdmin
		});
	} catch (error) {
		return noStore({ error: errorMessage(error, 'Login failed') }, errorStatus(error));
	}
};
