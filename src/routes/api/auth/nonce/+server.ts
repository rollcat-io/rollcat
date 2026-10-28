import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { ApiError, apiError, readJson, requireString } from '#lib/server/api';
import { createNonce, isValidWallet } from '#lib/server/auth';
import { getDb } from '#lib/server/db';

export const POST: RequestHandler = async ({ request, platform, url }) => {
	try {
		const body = await readJson<{ wallet?: string }>(request);
		const wallet = requireString(body.wallet, 'Wallet', 64);
		if (!isValidWallet(wallet)) throw new ApiError(400, 'Invalid Solana wallet address');

		const result = await createNonce(getDb(platform), wallet, url.host);
		return json(result, { headers: { 'cache-control': 'no-store' } });
	} catch (error) {
		return apiError(error);
	}
};
