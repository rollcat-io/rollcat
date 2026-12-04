-- Guest accounts, referable balances, and catSOL chips.
--
-- Old accounts and rounds predate split balances and referrals, so they are
-- cleared instead of half-migrated. Old data is disposable by design.
TRUNCATE TABLE users RESTART IDENTITY CASCADE;

-- A guest has no wallet until they link one. Wallet addresses stay unique, and
-- Postgres allows many NULL wallets for guests.
ALTER TABLE users ALTER COLUMN wallet DROP NOT NULL;
ALTER TABLE users ADD COLUMN cat_balance NUMERIC(39, 0) NOT NULL DEFAULT 0
    CHECK (cat_balance >= 0);
ALTER TABLE users ADD COLUMN referrer_id BIGINT REFERENCES users (id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN referral_sol_earned NUMERIC(39, 0) NOT NULL DEFAULT 0
    CHECK (referral_sol_earned >= 0);
ALTER TABLE users ADD COLUMN referral_cat_earned NUMERIC(39, 0) NOT NULL DEFAULT 0
    CHECK (referral_cat_earned >= 0);
CREATE INDEX users_referrer_idx ON users (referrer_id);
CREATE UNIQUE INDEX users_name_lower_key ON users (lower(name));

-- Guest rounds have no wallet attached. The stake is split by the balance it
-- was debited from so voids and referral fees can be returned to the same pot.
ALTER TABLE games ALTER COLUMN wallet DROP NOT NULL;
ALTER TABLE games ADD COLUMN cat_stake NUMERIC(39, 0) NOT NULL DEFAULT 0
    CHECK (cat_stake >= 0);
ALTER TABLE games ADD COLUMN sol_stake NUMERIC(39, 0) NOT NULL DEFAULT 0
    CHECK (sol_stake >= 0);
ALTER TABLE games ADD CONSTRAINT games_stake_split CHECK (cat_stake + sol_stake = stake);

ALTER TYPE ledger_kind ADD VALUE IF NOT EXISTS 'referral';
ALTER TYPE ledger_kind ADD VALUE IF NOT EXISTS 'gift_fund';
ALTER TYPE ledger_kind ADD VALUE IF NOT EXISTS 'gift_claim';
ALTER TABLE ledger_entries ADD COLUMN currency TEXT NOT NULL DEFAULT 'sol'
    CHECK (currency IN ('sol', 'cat'));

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
