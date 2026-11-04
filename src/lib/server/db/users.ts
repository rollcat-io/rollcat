import { nowSec } from '#lib/game/time';

import type { Db } from './connection';
import type { UserRow } from './types';

export async function getUserByWallet(db: Db, wallet: string): Promise<UserRow | null> {
	const row = db.prepare<[string], UserRow>('SELECT * FROM users WHERE wallet = ?').get(wallet);
	return row ?? null;
}

export async function getUserById(db: Db, id: number): Promise<UserRow | null> {
	const row = db.prepare<[number], UserRow>('SELECT * FROM users WHERE id = ?').get(id);
	return row ?? null;
}

export async function getOrCreateUser(db: Db, wallet: string): Promise<UserRow> {
	const now = nowSec();
	db.prepare<[string, number, number], unknown>(
		`INSERT INTO users (wallet, created_at, updated_at) VALUES (?, ?, ?)
		 ON CONFLICT(wallet) DO NOTHING`
	).run(wallet, now, now);
	const user = await getUserByWallet(db, wallet);
	if (!user) throw new Error('Failed to create user');
	return user;
}
