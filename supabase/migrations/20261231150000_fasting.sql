-- Fasting-friendly dishes (mirrors src/db.ts).
-- Fasting-friendly dishes (ጾም): restaurants tick it; /food can show only these on fasting days.
ALTER TABLE items ADD COLUMN IF NOT EXISTS fasting INTEGER NOT NULL DEFAULT 0;
