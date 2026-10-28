import type { GameStatus, GameView, Leaderboard, SessionUser } from '#lib/game/types';
import { SCHEMA_STATEMENTS } from './schema';
import { getRuntimeEnv } from './env';
import { nowSec } from '#lib/game/time';

export { nowSec } from '#lib/game/time';

export interface UserRow {
	id: number;
	wallet: string;
	balance_lamports: number;
	total_won_lamports: number;
	total_spent_lamports: number;
	games_played: number;
	created_at: number;
	updated_at: number;
}

export interface GameRow {
	id: string;
	user_id: number;
	wallet: string;
	direction: 'up' | 'down';
	stake_lamports: number;
	fee_lamports: number;
	start_ts: number;
	end_ts: number;
	start_price: number;
	end_price: number | null;
	price_source: string;
	status: GameStatus;
	payout_lamports: number;
	created_at: number;
	settled_at: number | null;
}

export interface AdminGameRow {
	id: string;
	wallet: string;
	direction: 'up' | 'down';
	stake_lamports: number;
	fee_lamports: number;
	start_price: number | null;
	end_price: number | null;
	status: GameStatus;
	payout_lamports: number;
	created_at: number;
	settled_at: number | null;
}

export interface AdminDepositRow {
	signature: string;
	wallet: string;
	lamports: number;
	block_time: number | null;
	created_at: number;
}

export interface AdminWithdrawalRow {
	id: string;
	wallet: string;
	lamports: number;
	signature: string | null;
	status: string;
	created_at: number;
	error: string | null;
}

export interface AdminTotals {
	users: number;
	games: number;
	pendingGames: number;
	settledGames: number;
	totalStakeLamports: number;
	totalFeeLamports: number;
	settledStakeLamports: number;
	settledFeeLamports: number;
	totalPayoutLamports: number;
	depositsCount: number;
	depositsLamports: number;
	withdrawalsCount: number;
	pendingWithdrawals: number;
	userLiabilityLamports: number;
	pendingPotentialLamports: number;
}

export interface AdminSnapshot {
	totals: AdminTotals;
	recentGames: AdminGameRow[];
	recentDeposits: AdminDepositRow[];
	recentWithdrawals: AdminWithdrawalRow[];
}

let schemaReady: Promise<void> | null = null;

export function getDb(platform: App.Platform | undefined): D1Database {
	const runtimeEnv = getRuntimeEnv(platform) as { DB?: D1Database };
	const db = runtimeEnv.DB;
	if (!db) {
		throw new Error('D1 binding "DB" is missing. Check wrangler.jsonc and run npm run db:migrate.');
	}
	return db;
}

export async function ensureSchema(db: D1Database): Promise<void> {
	if (!schemaReady) {
		schemaReady = db
			.batch(SCHEMA_STATEMENTS.map((statement) => db.prepare(statement)))
			.then(() => undefined)
			.catch((error) => {
				schemaReady = null;
				throw error;
			});
	}
	await schemaReady;
}

export function toSessionUser(row: UserRow): SessionUser {
	return {
		wallet: row.wallet,
		balanceLamports: row.balance_lamports,
		totalWonLamports: row.total_won_lamports,
		totalSpentLamports: row.total_spent_lamports,
		gamesPlayed: row.games_played
	};
}

export function mapGame(row: GameRow): GameView {
	return {
		id: row.id,
		direction: row.direction,
		stakeLamports: row.stake_lamports,
		feeLamports: row.fee_lamports,
		debitLamports: row.stake_lamports + row.fee_lamports,
		startTs: row.start_ts,
		endTs: row.end_ts,
		startPrice: row.start_price,
		endPrice: row.end_price,
		status: row.status,
		payoutLamports: row.payout_lamports
	};
}

export async function getUserByWallet(db: D1Database, wallet: string): Promise<UserRow | null> {
	const row = await db
		.prepare('SELECT * FROM users WHERE wallet = ?')
		.bind(wallet)
		.first<UserRow>();
	return row ?? null;
}

export async function getUserById(db: D1Database, id: number): Promise<UserRow | null> {
	const row = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRow>();
	return row ?? null;
}

export async function getOrCreateUser(db: D1Database, wallet: string): Promise<UserRow> {
	const now = nowSec();
	await db
		.prepare(
			`INSERT INTO users (wallet, created_at, updated_at) VALUES (?, ?, ?)
			 ON CONFLICT(wallet) DO NOTHING`
		)
		.bind(wallet, now, now)
		.run();
	const user = await getUserByWallet(db, wallet);
	if (!user) throw new Error('Failed to create user');
	return user;
}

export async function getGameRow(db: D1Database, id: string): Promise<GameRow | null> {
	const row = await db.prepare('SELECT * FROM games WHERE id = ?').bind(id).first<GameRow>();
	return row ?? null;
}

export async function getPendingGameForUser(
	db: D1Database,
	userId: number
): Promise<GameRow | null> {
	const row = await db
		.prepare(
			`SELECT * FROM games WHERE user_id = ? AND status = 'pending'
			 ORDER BY created_at DESC LIMIT 1`
		)
		.bind(userId)
		.first<GameRow>();
	return row ?? null;
}

export async function getLeaderboard(db: D1Database): Promise<Leaderboard> {
	const [winnersResult, losersResult] = await Promise.all([
		db
			.prepare(
				`SELECT wallet, (total_won_lamports - total_spent_lamports) AS net, games_played AS games
				 FROM users
				 WHERE games_played > 0
				 ORDER BY net DESC, games DESC, wallet ASC
				 LIMIT 5`
			)
			.all<{ wallet: string; net: number; games: number }>(),
		db
			.prepare(
				`SELECT wallet, (total_won_lamports - total_spent_lamports) AS net, games_played AS games
				 FROM users
				 WHERE games_played > 0
				 ORDER BY net ASC, games DESC, wallet ASC
				 LIMIT 8`
			)
			.all<{ wallet: string; net: number; games: number }>()
	]);

	const winners = (winnersResult.results ?? []).map((row) => ({
		wallet: row.wallet,
		netLamports: Number(row.net),
		games: Number(row.games)
	}));
	const winnerWallets = new Set(winners.map((entry) => entry.wallet));
	const losers = (losersResult.results ?? [])
		.filter((row) => !winnerWallets.has(row.wallet))
		.slice(0, 5)
		.map((row) => ({
			wallet: row.wallet,
			netLamports: Number(row.net),
			games: Number(row.games)
		}));

	return { winners, losers };
}

export async function getSolvencyNumbers(
	db: D1Database
): Promise<{ liabilities: number; pendingPotential: number }> {
	const row = await db
		.prepare(
			`SELECT
				(SELECT COALESCE(SUM(balance_lamports), 0) FROM users) AS liabilities,
				(SELECT COALESCE(SUM(stake_lamports * 2), 0) FROM games WHERE status = 'pending') AS pending_potential`
		)
		.first<{ liabilities: number; pending_potential: number }>();
	return {
		liabilities: Number(row?.liabilities ?? 0),
		pendingPotential: Number(row?.pending_potential ?? 0)
	};
}

export async function getSetting(db: D1Database, key: string, fallback: string): Promise<string> {
	const row = await db
		.prepare('SELECT value FROM settings WHERE key = ?')
		.bind(key)
		.first<{ value: string }>();
	return row?.value ?? fallback;
}

export async function setSetting(db: D1Database, key: string, value: string): Promise<void> {
	await db
		.prepare(
			`INSERT INTO settings (key, value) VALUES (?, ?)
			 ON CONFLICT(key) DO UPDATE SET value = excluded.value`
		)
		.bind(key, value)
		.run();
}

export async function getAdminSnapshot(db: D1Database): Promise<AdminSnapshot> {
	const [totalsRow, recentGames, recentDeposits, recentWithdrawals] = await Promise.all([
		db
			.prepare(
				`SELECT
					(SELECT COUNT(*) FROM users) AS users,
					(SELECT COUNT(*) FROM games) AS games,
					(SELECT COUNT(*) FROM games WHERE status = 'pending') AS pending_games,
					(SELECT COUNT(*) FROM games WHERE status != 'pending') AS settled_games,
					(SELECT COALESCE(SUM(stake_lamports), 0) FROM games) AS total_stake,
					(SELECT COALESCE(SUM(fee_lamports), 0) FROM games) AS total_fee,
					(SELECT COALESCE(SUM(stake_lamports), 0) FROM games WHERE status IN ('won', 'lost')) AS settled_stake,
					(SELECT COALESCE(SUM(fee_lamports), 0) FROM games WHERE status IN ('won', 'lost')) AS settled_fee,
					(SELECT COALESCE(SUM(payout_lamports), 0) FROM games) AS total_payout,
					(SELECT COUNT(*) FROM deposits) AS deposits_count,
					(SELECT COALESCE(SUM(lamports), 0) FROM deposits) AS deposits_lamports,
					(SELECT COUNT(*) FROM withdrawals) AS withdrawals_count,
					(SELECT COUNT(*) FROM withdrawals WHERE status IN ('pending', 'sent')) AS pending_withdrawals,
					(SELECT COALESCE(SUM(balance_lamports), 0) FROM users) AS user_liability,
					(SELECT COALESCE(SUM(stake_lamports * 2), 0) FROM games WHERE status = 'pending') AS pending_potential`
			)
			.first<Record<string, number>>(),
		db
			.prepare(
				`SELECT id, wallet, direction, stake_lamports, fee_lamports, start_price, end_price,
					status, payout_lamports, created_at, settled_at
				 FROM games ORDER BY created_at DESC LIMIT 25`
			)
			.all<AdminGameRow>(),
		db
			.prepare(
				`SELECT signature, wallet, lamports, block_time, created_at
				 FROM deposits ORDER BY created_at DESC LIMIT 12`
			)
			.all<AdminDepositRow>(),
		db
			.prepare(
				`SELECT id, wallet, lamports, signature, status, created_at, error
				 FROM withdrawals ORDER BY created_at DESC LIMIT 12`
			)
			.all<AdminWithdrawalRow>()
	]);

	const row = totalsRow ?? {};
	return {
		totals: {
			users: Number(row.users ?? 0),
			games: Number(row.games ?? 0),
			pendingGames: Number(row.pending_games ?? 0),
			settledGames: Number(row.settled_games ?? 0),
			totalStakeLamports: Number(row.total_stake ?? 0),
			totalFeeLamports: Number(row.total_fee ?? 0),
			settledStakeLamports: Number(row.settled_stake ?? 0),
			settledFeeLamports: Number(row.settled_fee ?? 0),
			totalPayoutLamports: Number(row.total_payout ?? 0),
			depositsCount: Number(row.deposits_count ?? 0),
			depositsLamports: Number(row.deposits_lamports ?? 0),
			withdrawalsCount: Number(row.withdrawals_count ?? 0),
			pendingWithdrawals: Number(row.pending_withdrawals ?? 0),
			userLiabilityLamports: Number(row.user_liability ?? 0),
			pendingPotentialLamports: Number(row.pending_potential ?? 0)
		},
		recentGames: recentGames.results ?? [],
		recentDeposits: recentDeposits.results ?? [],
		recentWithdrawals: recentWithdrawals.results ?? []
	};
}
