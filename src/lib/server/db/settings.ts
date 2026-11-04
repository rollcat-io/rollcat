import type { Db } from './connection';

export async function getSetting(db: Db, key: string, fallback: string): Promise<string> {
	const row = db
		.prepare<[string], { value: string }>('SELECT value FROM settings WHERE key = ?')
		.get(key);
	return row?.value ?? fallback;
}

export async function setSetting(db: Db, key: string, value: string): Promise<void> {
	db.prepare<[string, string], unknown>(
		`INSERT INTO settings (key, value) VALUES (?, ?)
		 ON CONFLICT(key) DO UPDATE SET value = excluded.value`
	).run(key, value);
}
