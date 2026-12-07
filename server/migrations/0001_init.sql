-- ROLLCAT schema. All amounts are exact NUMERIC(39, 0) values in lamports,
-- so on-chain u64 balances and their sums can never overflow.

CREATE TYPE game_direction AS ENUM ('up', 'down');
CREATE TYPE game_status AS ENUM ('pending', 'won', 'lost', 'void');
CREATE TYPE withdrawal_status AS ENUM ('pending', 'sent', 'confirmed', 'failed');
CREATE TYPE ledger_kind AS ENUM (
    'deposit',
    'withdraw',
    'withdraw_refund',
    'win',
    'loss',
    'void_refund',
    'referral',
    'gift_fund',
    'gift_claim',
    'stake'
);

-- Custom profile pictures are normalized to small JPEGs and stored once by
-- content hash. Users reference an avatar by id; the API serves it from an
-- immutable, cacheable URL.
CREATE TABLE avatars (
    id           TEXT PRIMARY KEY CHECK (id ~ '^[0-9a-f]{64}$'),
    content_type TEXT NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
    bytes        BYTEA NOT NULL CHECK (octet_length(bytes) BETWEEN 1 AND 131072),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Social identity. Every player gets a gfycat-style handle shown on the
-- leaderboard, social proof feed, and live chart. Guests have no wallet until
-- they link one; Postgres allows many NULL wallets.
CREATE TABLE users (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    wallet              TEXT UNIQUE,
    name                TEXT NOT NULL,
    avatar_id           TEXT REFERENCES avatars (id) ON DELETE SET NULL,
    balance             NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (balance >= 0),
    cat_balance         NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (cat_balance >= 0),
    total_won           NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (total_won >= 0),
    total_spent         NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (total_spent >= 0),
    games_played        BIGINT NOT NULL DEFAULT 0 CHECK (games_played >= 0),
    referrer_id         BIGINT REFERENCES users (id) ON DELETE SET NULL,
    referral_sol_earned NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (referral_sol_earned >= 0),
    referral_cat_earned NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (referral_cat_earned >= 0),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT users_name_key UNIQUE (name),
    CONSTRAINT users_name_length CHECK (char_length(name) BETWEEN 3 AND 48)
);

CREATE UNIQUE INDEX users_name_lower_key ON users (lower(name));
CREATE INDEX users_referrer_idx ON users (referrer_id);

CREATE INDEX users_net_idx
    ON users ((total_won - total_spent))
    WHERE games_played > 0;

-- Guest rounds have no wallet attached. The stake is split by the balance it
-- was debited from so voids and referral fees can be returned to the same pot.
-- Chart markers need the exact one-second candle that produced each price:
-- game timestamps sit on wall-clock seconds while prices are candle closes
-- strictly before them, so start_price_ts/end_price_ts anchor the markers.
CREATE TABLE games (
    id             UUID PRIMARY KEY,
    user_id        BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    wallet         TEXT,
    direction      game_direction NOT NULL,
    stake          NUMERIC(39, 0) NOT NULL CHECK (stake > 0),
    cat_stake      NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (cat_stake >= 0),
    sol_stake      NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (sol_stake >= 0),
    start_ts       BIGINT NOT NULL,
    end_ts         BIGINT NOT NULL,
    start_price    NUMERIC(24, 8) NOT NULL,
    end_price      NUMERIC(24, 8),
    start_price_ts BIGINT NOT NULL,
    end_price_ts   BIGINT,
    price_source   TEXT NOT NULL DEFAULT 'binance',
    status         game_status NOT NULL DEFAULT 'pending',
    payout         NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (payout >= 0),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    settled_at     TIMESTAMPTZ,
    CONSTRAINT games_end_after_start CHECK (end_ts > start_ts),
    CONSTRAINT games_payout_when_settled CHECK (
        status = 'pending' OR status = 'void' OR payout >= 0
    ),
    CONSTRAINT games_stake_split CHECK (cat_stake + sol_stake = stake)
);

CREATE INDEX games_user_status_idx ON games (user_id, status);
CREATE INDEX games_status_end_idx ON games (status, end_ts);
CREATE INDEX games_settled_idx ON games (settled_at);
CREATE INDEX games_created_at_idx ON games (created_at DESC);
CREATE UNIQUE INDEX games_one_pending_per_user
    ON games (user_id)
    WHERE status = 'pending';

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
    id                      UUID PRIMARY KEY,
    user_id                 BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    wallet                  TEXT NOT NULL,
    amount                  NUMERIC(39, 0) NOT NULL CHECK (amount > 0),
    fee                     NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (fee >= 0),
    net                     NUMERIC(39, 0) NOT NULL DEFAULT 0 CHECK (net >= 0),
    request_id              TEXT,
    signature               TEXT,
    -- The signed, base64-encoded wire transaction. It is recorded before the
    -- first broadcast so the reconciler can keep re-sending the exact same
    -- transaction until its blockhash expires.
    raw_transaction         TEXT,
    last_valid_block_height BIGINT,
    status                  withdrawal_status NOT NULL DEFAULT 'pending',
    error                   TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT withdrawals_request_id_length
        CHECK (request_id IS NULL OR char_length(request_id) BETWEEN 1 AND 128)
);

CREATE INDEX withdrawals_user_idx ON withdrawals (user_id);
CREATE INDEX withdrawals_status_idx ON withdrawals (status);
CREATE INDEX withdrawals_created_at_idx ON withdrawals (created_at DESC);
-- The background reconciler scans only unresolved rows.
CREATE INDEX withdrawals_unresolved_idx
    ON withdrawals (created_at)
    WHERE status IN ('pending', 'sent');
CREATE UNIQUE INDEX withdrawals_request_id_key
    ON withdrawals (user_id, request_id)
    WHERE request_id IS NOT NULL;

CREATE TABLE ledger_entries (
    ref         TEXT PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    kind        ledger_kind NOT NULL,
    currency    TEXT NOT NULL DEFAULT 'sol' CHECK (currency IN ('sol', 'cat')),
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

-- Ephemeral presence for the "online" counter in the top bar. Visitors keep a
-- stable local id and send a heartbeat while the app is open.
CREATE TABLE presence (
    visitor_id TEXT PRIMARY KEY,
    last_seen  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT presence_visitor_id_length CHECK (char_length(visitor_id) BETWEEN 8 AND 64)
);

CREATE INDEX presence_last_seen_idx ON presence (last_seen);

-- Withdrawal fees are runtime configuration. `WITHDRAW_FEE_BPS` seeds the
-- initial value on first boot; after that this row is authoritative and admins
-- change it from the admin page. A singleton row keeps the value explicit and
-- lets us add more fee knobs without another settings lookup.
CREATE TABLE withdraw_fee_config (
    singleton        BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
    withdraw_fee_bps INTEGER NOT NULL CHECK (withdraw_fee_bps BETWEEN 0 AND 10000),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The initial referral share is seeded from REFERRAL_FEE_BPS on first boot and
-- is authoritative in the database afterwards.
CREATE TABLE referral_fee_config (
    singleton        BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
    referral_fee_bps INTEGER NOT NULL CHECK (referral_fee_bps BETWEEN 0 AND 10000),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A creator pays SOL for catSOL chips that only the first account redeeming the
-- code can claim. The code doubles as a referral code.
CREATE TABLE gift_invites (
    code       TEXT PRIMARY KEY,
    creator_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    amount     NUMERIC(39, 0) NOT NULL CHECK (amount > 0),
    claimed_by BIGINT REFERENCES users (id) ON DELETE SET NULL,
    claimed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT gift_invites_code_check
        CHECK (code ~ '^[A-Za-z0-9][A-Za-z0-9_-]{1,22}[A-Za-z0-9]$')
);

CREATE UNIQUE INDEX gift_invites_code_lower_key ON gift_invites (lower(code));
CREATE INDEX gift_invites_creator_idx ON gift_invites (creator_id);
