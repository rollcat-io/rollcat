import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

import Database from 'better-sqlite3';

import { DATABASE_PATH } from '$app/env/private';

import { SCHEMA_STATEMENTS } from '../schema';

export type Db = Database.Database;

// Legacy filename kept so existing installs keep their data.
const DEFAULT_DB_PATH = 'data/upupgo.db';

// A global cache keeps a single connection alive across Vite HMR reloads in dev.
const globalForDb = globalThis as typeof globalThis & { __rollInuDb?: Database.Database };

// Older databases still carry the removed entry-fee column. Drop it so inserts
// that no longer reference the fee keep working.
function dropLegacyFeeColumn(db: Db): void {
	const columns = db.prepare<[], { name: string }>('PRAGMA table_info(games)').all();
	if (columns.some((column) => column.name === 'fee_lamports')) {
		db.exec('ALTER TABLE games DROP COLUMN fee_lamports');
	}
}

export function getDb(): Db {
	if (globalForDb.__rollInuDb) return globalForDb.__rollInuDb;

	const path = resolve(DATABASE_PATH || DEFAULT_DB_PATH);
	mkdirSync(dirname(path), { recursive: true });
	const db = new Database(path);
	db.pragma('journal_mode = WAL');
	db.pragma('busy_timeout = 5000');
	db.pragma('foreign_keys = ON');
	db.transaction(() => {
		for (const statement of SCHEMA_STATEMENTS) db.exec(statement);
		dropLegacyFeeColumn(db);
	})();
	globalForDb.__rollInuDb = db;
	return db;
}
