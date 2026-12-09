-- Short-lived log of how place loading went in people's browsers (no personal info), for troubleshooting.
CREATE TABLE IF NOT EXISTS diag_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at INTEGER NOT NULL,
  kind TEXT NOT NULL,
  detail TEXT NOT NULL,
  device TEXT
);
CREATE INDEX IF NOT EXISTS diag_log_created ON diag_log (created_at);
