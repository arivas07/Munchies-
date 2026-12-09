-- Adds goals, recovery codes, favorites, community menus, reports, food log,
-- login rate limiting, and group session extras (budget, timer, vetoes, drivers, tiebreaker, ratings).
ALTER TABLE users ADD COLUMN recovery_hash TEXT;
ALTER TABLE users ADD COLUMN goals TEXT;
ALTER TABLE food_sessions ADD COLUMN budget INTEGER;
ALTER TABLE food_sessions ADD COLUMN ends_at INTEGER;
ALTER TABLE food_sessions ADD COLUMN spin_place_id TEXT;
ALTER TABLE food_sessions ADD COLUMN spin_place_name TEXT;
ALTER TABLE food_sessions ADD COLUMN spin_at INTEGER;

CREATE TABLE IF NOT EXISTS vetoes (
  session_id INTEGER NOT NULL REFERENCES food_sessions(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  place_id TEXT NOT NULL,
  place_name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (session_id, user_id)
);

CREATE TABLE IF NOT EXISTS session_drivers (
  session_id INTEGER NOT NULL REFERENCES food_sessions(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seats INTEGER NOT NULL,
  PRIMARY KEY (session_id, user_id)
);

CREATE TABLE IF NOT EXISTS ratings (
  session_id INTEGER NOT NULL REFERENCES food_sessions(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  place_id TEXT NOT NULL,
  value INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (session_id, user_id)
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  place_id TEXT NOT NULL,
  place_name TEXT NOT NULL,
  info TEXT,
  usual TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, place_id)
);

CREATE TABLE IF NOT EXISTS menu_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  place_id TEXT NOT NULL,
  place_name TEXT NOT NULL,
  name TEXT NOT NULL,
  cat TEXT,
  cal INTEGER NOT NULL,
  p REAL NOT NULL,
  c REAL NOT NULL,
  f REAL NOT NULL,
  price REAL,
  added_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_menu_place ON menu_items(place_id);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  place_id TEXT NOT NULL,
  place_name TEXT NOT NULL,
  kind TEXT NOT NULL,
  note TEXT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reports_place ON reports(place_id);

CREATE TABLE IF NOT EXISTS food_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  name TEXT NOT NULL,
  place_name TEXT,
  cal INTEGER NOT NULL,
  p REAL NOT NULL,
  c REAL NOT NULL,
  f REAL NOT NULL,
  price REAL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_log_user_day ON food_log(user_id, day);

CREATE TABLE IF NOT EXISTS login_attempts (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);
