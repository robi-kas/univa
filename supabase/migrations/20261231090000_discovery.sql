-- Discovery (mirrors src/db.ts): merchant shop pin and delivery radius.
-- Discovery: where a merchant's shop is (a map pin) and how far they deliver, for "Shops near you".
ALTER TABLE merchants ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE merchants ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
ALTER TABLE merchants ADD COLUMN IF NOT EXISTS delivery_km INTEGER NOT NULL DEFAULT 10 CHECK (delivery_km BETWEEN 1 AND 100);
