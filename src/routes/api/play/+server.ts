import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import type { Direction } from '#lib/game/types';
import { ApiError, apiError, readJson } from '#lib/server/api';
import { getServerConfig } from '#lib/server/config';
import { getDb, mapGame } from '#lib/server/db';
import { createGame } from '#lib/server/games';
import { describeDisabledReason, getTreasuryStatus } from '#lib/server/treasury';

export const POST: RequestHandler = async ({ request, platform, locals }) => {
	try {
		if (!locals.user) throw new ApiError(401, 'Log in to play');
		const body = await readJson<{ direction?: string }>(request);
		const direction = body.direction;
		if (direction !== 'up' && direction !== 'down') {
			throw new ApiError(400, 'Choose up or down');
		}

		const config = getServerConfig(platform);
		const db = getDb(platform);
		const treasury = await getTreasuryStatus(db, config, {
			prospectiveOutcomeLamports: config.stakeLamports * 2
		});
		if (!treasury.playEnabled) {
			throw new ApiError(503, describeDisabledReason(treasury.reason), {
				reason: treasury.reason
			});
		}

		const created = await createGame(db, config, locals.user, direction as Direction);
		return json(
			{
				game: mapGame(created.game),
				balanceLamports: created.user.balance_lamports,
				serverNow: Date.now()
			},
			{ headers: { 'cache-control': 'no-store' } }
		);
	} catch (error) {
		return apiError(error);
	}
};
