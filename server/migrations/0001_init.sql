-- ROLL INU schema. All token amounts are exact NUMERIC(39, 0) values in base
-- units, so on-chain u64 balances and their sums can never overflow.

CREATE TYPE game_direction AS ENUM ('up', 'down');
CREATE TYPE game_status AS ENUM ('pending', 'won', 'lost', 'void');
CREATE TYPE withdrawal_status AS ENUM ('pending', 'sent', 'confirmed', 'failed');
CREATE TYPE ledger_kind AS ENUM (
    'deposit',
    'withdraw',
    'withdraw_refund',
    'win',
    'loss',
    'void_refund'
);

CREATE TABLE users (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    wallet        TEXT NOT NULL UNIQUE,
    balance       NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (balance >= 0),
    total_won     NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (total_won >= 0),
    total_spent   NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (total_spent >= 0),
    games_played  BIGINT NOT NULL DEFAULT 0 CHECK (games_played >= 0),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE games (
    id            UUID PRIMARY KEY,
    user_id       BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    wallet        TEXT NOT NULL,
    direction     game_direction NOT NULL,
    stake         NUMERIC(39, 0) NOT NULL CHECK (stake > 0),
    start_ts      BIGINT NOT NULL,
    end_ts        BIGINT NOT NULL,
    start_price   NUMERIC(24, 8) NOT NULL,
    end_price     NUMERIC(24, 8),
    price_source  TEXT NOT NULL DEFAULT 'binance',
    status        game_status NOT NULL DEFAULT 'pending',
    payout        NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (payout >= 0),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    settled_at    TIMESTAMPTZ,
    CONSTRAINT games_end_after_start CHECK (end_ts > start_ts),
    CONSTRAINT games_payout_when_settled CHECK (
        status = 'pending' OR status = 'void' OR payout >= 0
    )
);

CREATE INDEX games_user_status_idx ON games (user_id, status);
CREATE INDEX games_status_end_idx ON games (status, end_ts);
CREATE INDEX games_settled_idx ON games (settled_at);
CREATE INDEX games_created_at_idx ON games (created_at DESC);
CREATE UNIQUE INDEX games_one_pending_per_user
    ON games (user_id)
    WHERE status = 'pending';

CREATE INDEX users_net_idx
    ON users ((total_won - total_spent))
    WHERE games_played > 0;

CREATE TABLE deposits (
    signature   TEXT PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    wallet      TEXT NOT NULL,
    amount      NUMERIC(39, 0) NOT NULL CHECK (amount > 0),
    block_time  BIGINT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX deposits_user_idx ON deposits (user_id);
CREATE INDEX deposits_created_at_idx ON deposits (created_at DESC);

CREATE TABLE withdrawals (
    id          UUID PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    wallet      TEXT NOT NULL,
    amount      NUMERIC(39, 0) NOT NULL CHECK (amount > 0),
    signature   TEXT,
    status      withdrawal_status NOT NULL DEFAULT 'pending',
    error       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX withdrawals_user_idx ON withdrawals (user_id);
CREATE INDEX withdrawals_status_idx ON withdrawals (status);
CREATE INDEX withdrawals_created_at_idx ON withdrawals (created_at DESC);

CREATE TABLE ledger_entries (
    ref         TEXT PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    kind        ledger_kind NOT NULL,
    amount      NUMERIC(39, 0) NOT NULL,
    game_id     UUID REFERENCES games (id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ledger_entries_user_idx ON ledger_entries (user_id);
CREATE INDEX ledger_entries_kind_idx ON ledger_entries (kind);

CREATE TABLE settings (
    key         TEXT PRIMARY KEY,
    value       TEXT NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO settings (key, value) VALUES ('game_enabled', '1');

CREATE TABLE login_nonces (
    nonce       TEXT PRIMARY KEY,
    wallet      TEXT NOT NULL,
    message     TEXT NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    used_at     TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX login_nonces_wallet_idx ON login_nonces (wallet);
CREATE INDEX login_nonces_expiry_idx ON login_nonces (expires_at);
