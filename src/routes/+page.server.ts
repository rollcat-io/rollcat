import type { PageServerLoad } from './$types';
import { getServerConfig, toPublicConfig } from '#lib/server/config';
import {
	getDb,
	getLeaderboard,
	getPendingGameForUser,
	mapGame,
	toSessionUser
} from '#lib/server/db';
import { getMarket } from '#lib/server/price';
import { getTreasuryStatus } from '#lib/server/treasury';

export const load: PageServerLoad = async ({ locals, platform }) => {
	const config = getServerConfig(platform);
	const db = getDb(platform);

	const [leaderboard, treasury, market, pendingGame] = await Promise.all([
		getLeaderboard(db),
		getTreasuryStatus(db, config),
		getMarket(240).catch((error) => {
			console.error('initial market load failed', error);
			return { candles: [], source: 'binance' };
		}),
		locals.user ? getPendingGameForUser(db, locals.user.id) : Promise.resolve(null)
	]);

	return {
		config: toPublicConfig(config, treasury.playEnabled, treasury.reason, treasury.address),
		session: locals.user ? toSessionUser(locals.user) : null,
		isAdmin: locals.isAdmin,
		leaderboard,
		initialCandles: market.candles,
		pendingGame: pendingGame ? mapGame(pendingGame) : null,
		serverNow: Date.now()
	};
};
