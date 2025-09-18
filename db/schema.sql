-- Jobs and Bids schema
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  description TEXT NOT NULL,
  requirements TEXT NOT NULL,
  poster_name TEXT NOT NULL,
  poster_contact TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT (datetime('now')),
  expires_at DATETIME NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jobs_expires_at ON jobs (expires_at DESC);

CREATE TABLE IF NOT EXISTS bids (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  bidder_name TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  created_at DATETIME NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_bids_job_id ON bids (job_id);
CREATE INDEX IF NOT EXISTS idx_bids_amount ON bids (job_id, amount_cents);


