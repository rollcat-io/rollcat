/**
 * Runtime schema bootstrap. Mirrors migrations/0001_init.sql and 0002_one_pending_game.sql so a
 * fresh instance works without an explicit migration step. Deployments can also run
 * `npm run db:migrate`.
 */
export const SCHEMA_STATEMENTS = [
	`CREATE TABLE IF NOT EXISTS users (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		wallet TEXT NOT NULL UNIQUE,
		balance_lamports INTEGER NOT NULL DEFAULT 0,
		total_won_lamports INTEGER NOT NULL DEFAULT 0,
		total_spent_lamports INTEGER NOT NULL DEFAULT 0,
		games_played INTEGER NOT NULL DEFAULT 0,
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL
	)`,
	`CREATE TABLE IF NOT EXISTS games (
		id TEXT PRIMARY KEY,
		user_id INTEGER NOT NULL,
		wallet TEXT NOT NULL,
		direction TEXT NOT NULL CHECK (direction IN ('up', 'down')),
		stake_lamports INTEGER NOT NULL,
		fee_lamports INTEGER NOT NULL,
		start_ts INTEGER NOT NULL,
		end_ts INTEGER NOT NULL,
		start_price REAL,
		end_price REAL,
		price_source TEXT NOT NULL DEFAULT 'binance',
		status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'won', 'lost', 'void')),
		payout_lamports INTEGER NOT NULL DEFAULT 0,
		created_at INTEGER NOT NULL,
		settled_at INTEGER
	)`,
	`CREATE INDEX IF NOT EXISTS idx_games_user ON games (user_id, status)`,
	`CREATE INDEX IF NOT EXISTS idx_games_status ON games (status, end_ts)`,
	`CREATE INDEX IF NOT EXISTS idx_games_settled ON games (settled_at)`,
	`CREATE UNIQUE INDEX IF NOT EXISTS idx_games_one_pending ON games (user_id) WHERE status = 'pending'`,
	`CREATE TABLE IF NOT EXISTS deposits (
		signature TEXT PRIMARY KEY,
		user_id INTEGER NOT NULL,
		wallet TEXT NOT NULL,
		lamports INTEGER NOT NULL,
		block_time INTEGER,
		created_at INTEGER NOT NULL
	)`,
	`CREATE INDEX IF NOT EXISTS idx_deposits_user ON deposits (user_id)`,
	`CREATE TABLE IF NOT EXISTS withdrawals (
		id TEXT PRIMARY KEY,
		user_id INTEGER NOT NULL,
		wallet TEXT NOT NULL,
		lamports INTEGER NOT NULL,
		signature TEXT,
		status TEXT NOT NULL DEFAULT 'pending',
		error TEXT,
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL
	)`,
	`CREATE INDEX IF NOT EXISTS idx_withdrawals_user ON withdrawals (user_id)`,
	`CREATE TABLE IF NOT EXISTS ledger (
		ref TEXT PRIMARY KEY,
		user_id INTEGER NOT NULL,
		kind TEXT NOT NULL,
		amount_lamports INTEGER NOT NULL,
		game_id TEXT,
		created_at INTEGER NOT NULL
	)`,
	`CREATE INDEX IF NOT EXISTS idx_ledger_user ON ledger (user_id)`,
	`CREATE TABLE IF NOT EXISTS settings (
		key TEXT PRIMARY KEY,
		value TEXT NOT NULL
	)`,
	`CREATE TABLE IF NOT EXISTS nonces (
		nonce TEXT PRIMARY KEY,
		wallet TEXT NOT NULL,
		message TEXT NOT NULL,
		expires_at INTEGER NOT NULL,
		used INTEGER NOT NULL DEFAULT 0,
		created_at INTEGER NOT NULL
	)`,
	`CREATE INDEX IF NOT EXISTS idx_nonces_wallet ON nonces (wallet)`
];
