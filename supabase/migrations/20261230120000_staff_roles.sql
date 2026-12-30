-- Staff roles (mirrors src/db.ts, which also creates this idempotently at start-up).
-- What each role may do lives in src/roles.ts.

-- oauth_pending was added in code only; keep the migrations complete.
CREATE TABLE IF NOT EXISTS oauth_pending (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  next_path TEXT NOT NULL DEFAULT '',
  expires_at BIGINT NOT NULL
);
ALTER TABLE oauth_pending ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS staff_roles (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('super','admin','business','product','delivery','finance','marketing','support')),
  granted_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  granted_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, role)
);
ALTER TABLE staff_roles ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_role_check' AND pg_get_constraintdef(oid) NOT LIKE '%rider%') THEN
    ALTER TABLE users DROP CONSTRAINT users_role_check;
    ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('customer','staff','merchant','rider'));
  END IF;
END $$;

INSERT INTO staff_roles (user_id, role, granted_at)
  SELECT id, 'super', (extract(epoch FROM now()) * 1000)::bigint FROM users
  WHERE role = 'staff' AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'staff_roles_v1')
  ON CONFLICT DO NOTHING;
INSERT INTO settings (key, value) VALUES ('staff_roles_v1', '1') ON CONFLICT DO NOTHING;
