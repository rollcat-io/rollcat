import type { RequestHandler } from './$types';

import { LOGIN_CHALLENGE_MUTATION } from '#lib/api/documents';
import type { LoginChallengeDto } from '#lib/api/dto';
import { serverGql } from '#lib/server/backend';
import { errorMessage, errorStatus, noStore, readJson } from '#lib/server/http';

export const POST: RequestHandler = async ({ request }) => {
	const body = await readJson<{ wallet?: string }>(request);
	const wallet = body?.wallet?.trim();
	if (!wallet) return noStore({ error: 'Wallet is required' }, 400);

	try {
		const data = await serverGql<{ loginChallenge: LoginChallengeDto }>(
			LOGIN_CHALLENGE_MUTATION,
			{ wallet },
			null
		);
		return noStore(data.loginChallenge);
	} catch (error) {
		return noStore({ error: errorMessage(error, 'Could not start login') }, errorStatus(error));
	}
};
