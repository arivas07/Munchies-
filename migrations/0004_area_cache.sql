-- Shared cache of nearby-places lookups, so the first person in an area waits once
-- and everyone after them loads instantly.
CREATE TABLE IF NOT EXISTS area_cache (
  cell TEXT NOT NULL,          -- location snapped to a ~0.7 mile grid, e.g. "40.71,-74.01"
  radius REAL NOT NULL,        -- miles covered around the cell center
  body TEXT NOT NULL,          -- JSON array of slimmed places
  created_at INTEGER NOT NULL,
  PRIMARY KEY (cell, radius)
);
CREATE INDEX IF NOT EXISTS area_cache_created ON area_cache (created_at);
