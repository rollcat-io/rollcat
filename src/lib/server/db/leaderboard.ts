import type { Leaderboard } from '#lib/game/types';

import type { Db } from './connection';

interface LeaderboardRow {
	wallet: string;
	net: number;
	games: number;
}

const NET_EXPRESSION = '(total_won_lamports - total_spent_lamports)';

export async function getLeaderboard(db: Db): Promise<Leaderboard> {
	const winnersResult = db
		.prepare<[], LeaderboardRow>(
			`SELECT wallet, ${NET_EXPRESSION} AS net, games_played AS games
			 FROM users
			 WHERE games_played > 0
			 ORDER BY net DESC, games DESC, wallet ASC
			 LIMIT 5`
		)
		.all();
	const losersResult = db
		.prepare<[], LeaderboardRow>(
			`SELECT wallet, ${NET_EXPRESSION} AS net, games_played AS games
			 FROM users
			 WHERE games_played > 0
			 ORDER BY net ASC, games DESC, wallet ASC
			 LIMIT 8`
		)
		.all();

	const winners = winnersResult.map((row) => ({
		wallet: row.wallet,
		netLamports: Number(row.net),
		games: Number(row.games)
	}));
	const winnerWallets = new Set(winners.map((entry) => entry.wallet));
	const losers = losersResult
		.filter((row) => !winnerWallets.has(row.wallet))
		.slice(0, 5)
		.map((row) => ({
			wallet: row.wallet,
			netLamports: Number(row.net),
			games: Number(row.games)
		}));

	return { winners, losers };
}
