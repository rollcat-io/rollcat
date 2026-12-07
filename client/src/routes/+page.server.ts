import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

import { DEMO_MODE } from '$app/env/private';
import { BOOTSTRAP_QUERY } from '#lib/api/documents';
import type { BootstrapDto } from '#lib/api/dto';
import {
	mapConfig,
	mapGame,
	mapLeaderboard,
	mapRecentRoll,
	mapRollStats,
	mapSessionUser,
	optionalUnits,
	toUnits
} from '#lib/api/mappers';
import { DEMO_CONFIG, EMPTY_LEADERBOARD, EMPTY_ROLL_STATS } from '#lib/game/demo';
import { TOKEN_COOKIE } from '#lib/server/auth';
import { serverGql } from '#lib/server/backend';

export const load: PageServerLoad = async ({ cookies, url }) => {
	const referralCode = url.searchParams.get('ref')?.trim().slice(0, 64) ?? '';
	const giftCode = url.searchParams.get('gift')?.trim().slice(0, 64) ?? '';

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
			referralCode,
			giftCode,
			config: data ? mapConfig(data.config) : DEMO_CONFIG,
			session: null,
			isAdmin: false,
			leaderboard: data ? mapLeaderboard(data.leaderboard) : EMPTY_LEADERBOARD,
			recentGames: data?.recentGames?.map(mapRecentRoll) ?? [],
			rollStats: data?.rollStats ? mapRollStats(data.rollStats) : EMPTY_ROLL_STATS,
			onlineCount: data?.onlineCount ?? 0,
			housePnlUnits: toUnits(data?.housePnl),
			winningsAvailableUnits: optionalUnits(data?.winningsAvailable),
			initialCandles: data?.market.candles ?? [],
			pendingGame: null,
			serverNow: data?.market.serverNowMs || Date.now()
		};
	}

	const token = cookies.get(TOKEN_COOKIE) ?? null;
	const data = await serverGql<BootstrapDto>(BOOTSTRAP_QUERY, undefined, token);

	// Admins moderate the game and cannot play, so send them straight to the console.
	if (data.me?.isAdmin) throw redirect(307, '/admin');

	return {
		demoMode: false,
		referralCode,
		giftCode,
		config: mapConfig(data.config),
		session: data.me ? mapSessionUser(data.me.user) : null,
		isAdmin: Boolean(data.me?.isAdmin),
		leaderboard: mapLeaderboard(data.leaderboard),
		recentGames: data.recentGames.map(mapRecentRoll),
		rollStats: mapRollStats(data.rollStats),
		onlineCount: data.onlineCount,
		housePnlUnits: toUnits(data.housePnl),
		winningsAvailableUnits: optionalUnits(data.winningsAvailable),
		initialCandles: data.market.candles,
		pendingGame: data.pendingGame ? mapGame(data.pendingGame) : null,
		serverNow: data.market.serverNowMs || Date.now()
	};
};
