-- Withdrawal fees are runtime configuration. `WITHDRAW_FEE_BPS` seeds the
-- initial value on first boot; after that this row is authoritative and admins
-- change it from the admin page. A singleton row keeps the value explicit and
-- lets us add more fee knobs without another settings lookup.
CREATE TABLE withdraw_fee_config (
    singleton        BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
    withdraw_fee_bps INTEGER NOT NULL CHECK (withdraw_fee_bps BETWEEN 0 AND 10000),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
