-- UNIVA Food (mirrors src/db.ts).
-- UNIVA Food: a restaurant is a merchant of kind 'restaurant' with daily hours, a busy switch and a usual preparation time.
ALTER TABLE merchants ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'shop' CHECK (kind IN ('shop','restaurant'));
ALTER TABLE merchants ADD COLUMN IF NOT EXISTS open_from TEXT NOT NULL DEFAULT '08:00';
ALTER TABLE merchants ADD COLUMN IF NOT EXISTS open_to TEXT NOT NULL DEFAULT '22:00';
ALTER TABLE merchants ADD COLUMN IF NOT EXISTS busy INTEGER NOT NULL DEFAULT 0;
ALTER TABLE merchants ADD COLUMN IF NOT EXISTS prep_min INTEGER NOT NULL DEFAULT 20 CHECK (prep_min BETWEEN 5 AND 120);
-- A food order: once paid, the kitchen must accept it in a few minutes; then it is cooked and marked ready for the rider.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS food INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS kitchen TEXT NOT NULL DEFAULT '' CHECK (kitchen IN ('','waiting','accepted','rejected','ready'));
ALTER TABLE orders ADD COLUMN IF NOT EXISTS kitchen_at BIGINT NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS kitchen_due BIGINT NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS kitchen_told INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS kitchen_alerted INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS orders_kitchen ON orders(kitchen, kitchen_due) WHERE kitchen IN ('waiting','accepted');
-- The menu category: inactive, so the ordinary shop never lists it; restaurants' menus use it.
INSERT INTO categories (slug, name_en, name_am, full_en, full_am, icon, sizes_csv, option_label_en, option_label_am, pos, active, created_at)
  VALUES ('food', 'Food', 'ምግብ', 'Food & drinks', 'ምግብና መጠጥ', 'cookie', 'Regular, Large, Family', 'Portion', 'መጠን', 99, 0, (extract(epoch FROM now()) * 1000)::bigint)
  ON CONFLICT (slug) DO NOTHING;
