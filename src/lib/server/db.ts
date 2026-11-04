export { getDb, type Db } from './db/connection';
export { mapGame, toSessionUser } from './db/mappers';
export type {
	AdminDepositRow,
	AdminGameRow,
	AdminSnapshot,
	AdminTotals,
	AdminWithdrawalRow,
	GameRow,
	UserRow
} from './db/types';
export { getPendingGameForUser, getGameRow } from './db/games';
export { getOrCreateUser, getUserById, getUserByWallet } from './db/users';
export { getLeaderboard } from './db/leaderboard';
export { getSolvencyNumbers } from './db/solvency';
export { getSetting, setSetting } from './db/settings';
export { getAdminSnapshot } from './db/admin';
export { nowSec } from '#lib/game/time';
