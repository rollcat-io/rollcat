import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

import { getMarket } from '#lib/server/price';

export const GET: RequestHandler = async ({ url }) => {
	const limit = Number(url.searchParams.get('limit') ?? 180);
	try {
		const { candles, source } = await getMarket(Number.isFinite(limit) ? limit : 180);
		return json(
			{ candles, source, serverNow: Date.now() },
			{
				headers: {
					'cache-control': 'public, max-age=1, s-maxage=1, stale-while-revalidate=2'
				}
			}
		);
	} catch (error) {
		console.error('market route failed', error);
		return json({ error: 'Price feed unavailable' }, { status: 502 });
	}
};
