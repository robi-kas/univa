-- Map (mirrors src/db.ts): where a rider last was (Telegram live location), and the customer's checkout pin.
-- The shop's pickup point is kept in settings as shop_lat / shop_lng.
ALTER TABLE riders ADD COLUMN IF NOT EXISTS last_lat DOUBLE PRECISION;
ALTER TABLE riders ADD COLUMN IF NOT EXISTS last_lng DOUBLE PRECISION;
ALTER TABLE riders ADD COLUMN IF NOT EXISTS last_seen_at BIGINT NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
