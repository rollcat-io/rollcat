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
	})();
	globalForDb.__rollInuDb = db;
	return db;
}
