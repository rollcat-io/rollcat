import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { ApiError, apiError, readJson } from '#lib/server/api';
import { getServerConfig } from '#lib/server/config';
import { getDb, setSetting } from '#lib/server/db';
import { getTreasuryStatus } from '#lib/server/treasury';

export const POST: RequestHandler = async ({ request, platform, locals }) => {
	try {
		if (!locals.isAdmin) throw new ApiError(403, 'Admin only');
		const body = await readJson<{ gameEnabled?: unknown }>(request);
		if (typeof body.gameEnabled !== 'boolean') {
			throw new ApiError(400, 'gameEnabled must be a boolean');
		}
		const db = getDb(platform);
		await setSetting(db, 'game_enabled', body.gameEnabled ? '1' : '0');
		const treasury = await getTreasuryStatus(db, getServerConfig(platform));
		return json({ treasury }, { headers: { 'cache-control': 'no-store' } });
	} catch (error) {
		return apiError(error);
	}
};
