import type { RequestHandler } from './$types';

import { LINK_WALLET_MUTATION } from '#lib/api/documents';
import type { AuthPayloadDto } from '#lib/api/dto';
import { mapSessionUser } from '#lib/api/mappers';
import { TOKEN_COOKIE, sessionCookieOptions } from '#lib/server/auth';
import { serverGql } from '#lib/server/backend';
import { errorMessage, errorStatus, noStore, readJson } from '#lib/server/http';

export const POST: RequestHandler = async ({ request, cookies, url }) => {
	const body = await readJson<{ wallet?: string; nonce?: string; signature?: string }>(request);
	const wallet = body?.wallet?.trim();
	const nonce = body?.nonce?.trim();
	const signature = body?.signature?.trim();
	const token = cookies.get(TOKEN_COOKIE) ?? null;

	if (!token) return noStore({ error: 'Log in to continue' }, 401);
	if (!wallet || !nonce || !signature) {
		return noStore({ error: 'Wallet, nonce, and signature are required' }, 400);
	}

	try {
		const data = await serverGql<{ linkWallet: AuthPayloadDto }>(
			LINK_WALLET_MUTATION,
			{ wallet, nonce, signature },
			token
		);
		cookies.set(
			TOKEN_COOKIE,
			data.linkWallet.token,
			sessionCookieOptions(url.protocol === 'https:')
		);
		return noStore({
			user: mapSessionUser(data.linkWallet.user),
			isAdmin: data.linkWallet.isAdmin
		});
	} catch (error) {
		return noStore(
			{ error: errorMessage(error, 'Could not link that wallet') },
			errorStatus(error)
		);
	}
};
