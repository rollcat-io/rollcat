import type { PageServerLoad } from './$types';

import { BOOTSTRAP_QUERY } from '#lib/api/documents';
import type { BootstrapDto } from '#lib/api/dto';
import { mapConfig, mapGame, mapLeaderboard, mapSessionUser } from '#lib/api/mappers';
import { TOKEN_COOKIE } from '#lib/server/auth';
import { serverGql } from '#lib/server/backend';

export const load: PageServerLoad = async ({ cookies }) => {
	const token = cookies.get(TOKEN_COOKIE) ?? null;
	const data = await serverGql<BootstrapDto>(BOOTSTRAP_QUERY, undefined, token);

	return {
		config: mapConfig(data.config),
		session: data.me ? mapSessionUser(data.me.user) : null,
		isAdmin: Boolean(data.me?.isAdmin),
		leaderboard: mapLeaderboard(data.leaderboard),
		initialCandles: data.market.candles,
		pendingGame: data.pendingGame ? mapGame(data.pendingGame) : null,
		serverNow: data.market.serverNowMs || Date.now()
	};
};
