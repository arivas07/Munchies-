-- Group swipe matches ("It's a match!" -> keep swiping / go / spin the wheel), "Decide for us",
-- and college money (places near campus that take a school's card, like Gonzaga's Bulldog Bucks).

-- The place currently up for a group decision, from a match or from "Decide for us".
ALTER TABLE food_sessions ADD COLUMN proposal_place_id TEXT;
ALTER TABLE food_sessions ADD COLUMN proposal_place_name TEXT;
ALTER TABLE food_sessions ADD COLUMN proposal_info TEXT;
ALTER TABLE food_sessions ADD COLUMN proposal_source TEXT;   -- 'match' or 'decide'
ALTER TABLE food_sessions ADD COLUMN proposal_reason TEXT;
ALTER TABLE food_sessions ADD COLUMN proposal_at INTEGER;
-- Names on the wheel for a "spin the wheel" decision, so everyone sees the same wheel.
ALTER TABLE food_sessions ADD COLUMN spin_options TEXT;

-- People who are swiping in this session; "everyone" in a match means all of them.
CREATE TABLE IF NOT EXISTS session_participants (
  session_id INTEGER NOT NULL REFERENCES food_sessions(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (session_id, user_id)
);

-- Votes on the current proposal (proposal_at ties a vote to one proposal).
CREATE TABLE IF NOT EXISTS proposal_votes (
  session_id INTEGER NOT NULL REFERENCES food_sessions(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  proposal_at INTEGER NOT NULL,
  choice TEXT NOT NULL,                -- 'accept', 'continue' or 'wheel'
  PRIMARY KEY (session_id, user_id)
);

-- Matches the group chose to swipe past, so they don't pop up again.
CREATE TABLE IF NOT EXISTS session_dismissed (
  session_id INTEGER NOT NULL REFERENCES food_sessions(id) ON DELETE CASCADE,
  place_id TEXT NOT NULL,
  PRIMARY KEY (session_id, place_id)
);

-- Colleges and their campus money.
CREATE TABLE IF NOT EXISTS colleges (
  key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  card_name TEXT NOT NULL,             -- e.g. "Bulldog Bucks"
  nickname TEXT,                       -- e.g. "Zagbucks"
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  radius_mi REAL NOT NULL DEFAULT 3,   -- places that take the card are within this distance of campus
  created_at INTEGER NOT NULL
);

-- Places that take a college's money. Either one exact place (place_id), or every place with that
-- name near campus (name_key, used for the school's official list).
CREATE TABLE IF NOT EXISTS college_places (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  college_key TEXT NOT NULL REFERENCES colleges(key) ON DELETE CASCADE,
  place_id TEXT,
  name_key TEXT,
  place_name TEXT NOT NULL,
  source TEXT NOT NULL,                -- 'official' or 'student'
  added_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS college_places_college ON college_places (college_key);

ALTER TABLE users ADD COLUMN college TEXT;

-- Gonzaga: Bulldog Bucks (a.k.a. Zagbucks). Starting list from Gonzaga's "Bulldog Bucks Welcomed Here"
-- page (gonzaga.edu/BDB); students and the admin add the rest.
INSERT OR IGNORE INTO colleges (key, name, card_name, nickname, lat, lon, radius_mi, created_at)
VALUES ('gonzaga', 'Gonzaga University', 'Bulldog Bucks', 'Zagbucks', 47.6670, -117.4020, 3, 1796860000000);
INSERT INTO college_places (college_key, name_key, place_name, source, created_at)
SELECT 'gonzaga', k, n, 'official', 1796860000000 FROM (
  SELECT 'carlsjr' AS k, 'Carl''s Jr.' AS n UNION ALL
  SELECT 'carusos', 'Caruso''s' UNION ALL
  SELECT 'jimmyjohns', 'Jimmy John''s'
) WHERE NOT EXISTS (SELECT 1 FROM college_places WHERE college_key = 'gonzaga' AND source = 'official');
