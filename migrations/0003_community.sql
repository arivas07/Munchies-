-- Community hours, "still accurate?" votes, admin, site invites and feedback.
ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN invite_code TEXT;

-- Hours people add or fix for a place. One entry per person per place; the newest one is used.
CREATE TABLE IF NOT EXISTS place_hours (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  place_id TEXT NOT NULL,
  place_name TEXT NOT NULL,
  hours TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  UNIQUE (place_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_hours_place ON place_hours(place_id, created_at);

-- "Still accurate?" votes on a menu item (by name, or "c<id>" for community items) or on hours ("hours").
CREATE TABLE IF NOT EXISTS votes (
  place_id TEXT NOT NULL,
  item TEXT NOT NULL,
  place_name TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  value INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (place_id, item, user_id)
);

-- Invite links to the website itself (not a group), made from the admin page.
CREATE TABLE IF NOT EXISTS site_invites (
  code TEXT PRIMARY KEY,
  label TEXT,
  created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  rating INTEGER,
  message TEXT NOT NULL,
  page TEXT,
  created_at INTEGER NOT NULL
);
