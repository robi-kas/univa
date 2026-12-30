-- Proof of delivery (mirrors src/db.ts).
-- Proof of delivery: the customer gives the rider a 4-digit PIN (5 wrong tries lock it), and the rider may add a private photo.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_pin TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pin_tries INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_photo TEXT NOT NULL DEFAULT '';
