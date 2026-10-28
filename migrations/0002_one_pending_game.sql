CREATE UNIQUE INDEX IF NOT EXISTS idx_games_one_pending
ON games (user_id)
WHERE status = 'pending';
