import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { getDb, getLeaderboard } from '#lib/server/db';

export const GET: RequestHandler = async () => {
	const leaderboard = await getLeaderboard(getDb());
	return json(leaderboard, {
		headers: { 'cache-control': 'public, max-age=5, s-maxage=10' }
	});
};
