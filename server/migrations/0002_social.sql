-- Social identity. Every player gets a gfycat-style handle shown on the
-- leaderboard, social proof feed, and live chart.
--
-- Accounts created before handles existed have no name and no way to recover
-- one, so they are cleared rather than half-migrated. Old game data is
-- disposable by design.
ALTER TABLE users ADD COLUMN name TEXT;

TRUNCATE TABLE users RESTART IDENTITY CASCADE;

ALTER TABLE users ALTER COLUMN name SET NOT NULL;
ALTER TABLE users ADD CONSTRAINT users_name_key UNIQUE (name);
ALTER TABLE users ADD CONSTRAINT users_name_length CHECK (char_length(name) BETWEEN 3 AND 48);
