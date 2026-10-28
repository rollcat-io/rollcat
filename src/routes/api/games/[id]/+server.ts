import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { ApiError, apiError } from '#lib/server/api';
import { getDb, getUserById, mapGame, type GameRow } from '#lib/server/db';
import { settleGameIfDue } from '#lib/server/games';

export const GET: RequestHandler = async ({ params, platform, locals }) => {
	try {
		if (!locals.user) throw new ApiError(401, 'Log in to play');
		const db = getDb(platform);
		const game = await db
			.prepare('SELECT * FROM games WHERE id = ? AND user_id = ?')
			.bind(params.id, locals.user.id)
			.first<GameRow>();
		if (!game) throw new ApiError(404, 'Game not found');

		const result = await settleGameIfDue(db, game);
		const user = await getUserById(db, locals.user.id);
		return json(
			{
				game: mapGame(result.game),
				balanceLamports: user?.balance_lamports ?? locals.user.balance_lamports,
				serverNow: Date.now(),
				...(result.settled ? {} : { retryAfterMs: result.retryAfterMs ?? 800 })
			},
			{ headers: { 'cache-control': 'no-store' } }
		);
	} catch (error) {
		return apiError(error);
	}
};
