CREATE TABLE diagnostic_quick (
 id TEXT PRIMARY KEY, attempt TEXT NOT NULL UNIQUE, owner_hash TEXT NOT NULL,
 state TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, expires INTEGER NOT NULL
);
CREATE INDEX diagnostic_quick_expiry ON diagnostic_quick(expires);
