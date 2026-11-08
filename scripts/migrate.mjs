import Database from 'better-sqlite3';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const databasePath = resolve(process.env.DATABASE_PATH?.trim() || 'data/upupgo.db');
const migrationsDir = resolve('migrations');

mkdirSync(dirname(databasePath), { recursive: true });

const db = new Database(databasePath);
db.pragma('journal_mode = WAL');

const migrations = readdirSync(migrationsDir)
	.filter((file) => file.endsWith('.sql'))
	.sort();

db.transaction(() => {
	for (const file of migrations) {
		db.exec(readFileSync(join(migrationsDir, file), 'utf8'));
	}
})();

db.close();

console.log(`Applied ${migrations.length} migration(s) to ${databasePath}`);
