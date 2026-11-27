-- Chart markers need the exact one-second candle that produced each price.
-- Game timestamps sit on wall-clock seconds while prices are candle closes
-- strictly before them, so anchoring markers at start_ts/end_ts made them float
-- off the plotted line whenever the next second's close had moved.
ALTER TABLE games ADD COLUMN start_price_ts BIGINT;
ALTER TABLE games ADD COLUMN end_price_ts BIGINT;

-- Historical rows used the previous completed candle by construction.
UPDATE games SET start_price_ts = start_ts - 1;
UPDATE games
SET end_price_ts = end_ts - 1
WHERE status IN ('won', 'lost');

ALTER TABLE games ALTER COLUMN start_price_ts SET NOT NULL;
