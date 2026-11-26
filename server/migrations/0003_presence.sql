-- Ephemeral presence for the "online" counter in the top bar. Visitors keep a
-- stable local id and send a heartbeat while the app is open.
CREATE TABLE presence (
    visitor_id TEXT PRIMARY KEY,
    last_seen  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT presence_visitor_id_length CHECK (char_length(visitor_id) BETWEEN 8 AND 64)
);

CREATE INDEX presence_last_seen_idx ON presence (last_seen);
