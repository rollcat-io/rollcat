import type { PageServerLoad } from './$types';

import { DEMO_MODE } from '$app/env/private';
import { BOOTSTRAP_QUERY } from '#lib/api/documents';
import type { BootstrapDto } from '#lib/api/dto';
import { mapConfig, mapGame, mapLeaderboard, mapSessionUser } from '#lib/api/mappers';
import { DEMO_CONFIG, EMPTY_LEADERBOARD } from '#lib/game/demo';
import { TOKEN_COOKIE } from '#lib/server/auth';
import { serverGql } from '#lib/server/backend';

export const load: PageServerLoad = async ({ cookies }) => {
	if (DEMO_MODE) {
		// Demo-only deployments do not need accounts or wallets. The API is still
		// used for the configured round length and price history when reachable.
		const data = await serverGql<BootstrapDto>(
			BOOTSTRAP_QUERY,
			undefined,
			null,
			AbortSignal.timeout(2500)
		).catch(() => null);

		return {
			demoMode: true,
			config: data ? mapConfig(data.config) : DEMO_CONFIG,
			session: null,
			isAdmin: false,
			leaderboard: data ? mapLeaderboard(data.leaderboard) : EMPTY_LEADERBOARD,
			initialCandles: data?.market.candles ?? [],
			pendingGame: null,
			serverNow: data?.market.serverNowMs || Date.now()
		};
	}

	const token = cookies.get(TOKEN_COOKIE) ?? null;
	const data = await serverGql<BootstrapDto>(BOOTSTRAP_QUERY, undefined, token);

	return {
		demoMode: false,
		config: mapConfig(data.config),
		session: data.me ? mapSessionUser(data.me.user) : null,
		isAdmin: Boolean(data.me?.isAdmin),
		leaderboard: mapLeaderboard(data.leaderboard),
		initialCandles: data.market.candles,
		pendingGame: data.pendingGame ? mapGame(data.pendingGame) : null,
		serverNow: data.market.serverNowMs || Date.now()
	};
};
