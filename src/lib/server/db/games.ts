import type { Db } from './connection';
import type { GameRow } from './types';

export async function getGameRow(db: Db, id: string): Promise<GameRow | null> {
	const row = db.prepare<[string], GameRow>('SELECT * FROM games WHERE id = ?').get(id);
	return row ?? null;
}

export async function getPendingGameForUser(db: Db, userId: number): Promise<GameRow | null> {
	const row = db
		.prepare<[number], GameRow>(
			`SELECT * FROM games WHERE user_id = ? AND status = 'pending'
			 ORDER BY created_at DESC LIMIT 1`
		)
		.get(userId);
	return row ?? null;
}
