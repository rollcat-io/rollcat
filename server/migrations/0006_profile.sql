-- Custom profile pictures are normalized to small JPEGs and stored once by
-- content hash. Users reference an avatar by id; the API serves it from an
-- immutable, cacheable URL.
CREATE TABLE avatars (
    id           TEXT PRIMARY KEY CHECK (id ~ '^[0-9a-f]{64}$'),
    content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
    bytes        BYTEA NOT NULL CHECK (octet_length(bytes) BETWEEN 1 AND 131072),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE users ADD COLUMN avatar_id TEXT REFERENCES avatars (id) ON DELETE SET NULL;
