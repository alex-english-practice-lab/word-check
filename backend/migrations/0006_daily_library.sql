-- Immutable daily vocabulary releases. A candidate is invisible until the head moves.
CREATE TABLE daily_head (
 library_id TEXT PRIMARY KEY,
 release_id TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE daily_releases (
 id TEXT PRIMARY KEY,
 parent_id TEXT,
 restored_from TEXT,
 actor TEXT NOT NULL,
 note TEXT NOT NULL,
 master_meta TEXT NOT NULL,
 recognition_meta TEXT NOT NULL,
 word_count INTEGER NOT NULL,
 question_count INTEGER NOT NULL,
 active_words INTEGER NOT NULL,
 active_questions INTEGER NOT NULL,
 digest TEXT NOT NULL,
 created_at TEXT NOT NULL,
 request_id TEXT UNIQUE,
 draft_id TEXT,
 state TEXT NOT NULL CHECK(state IN ('candidate','published'))
);
CREATE TABLE daily_items (
 release_id TEXT NOT NULL REFERENCES daily_releases(id),
 kind TEXT NOT NULL CHECK(kind IN ('word','question')),
 id TEXT NOT NULL,
 payload_json TEXT NOT NULL,
 PRIMARY KEY(release_id,kind,id)
);
CREATE TABLE daily_drafts (
 id TEXT PRIMARY KEY,
 owner TEXT NOT NULL,
 base_release_id TEXT NOT NULL REFERENCES daily_releases(id),
 revision INTEGER NOT NULL DEFAULT 0,
 changes_json TEXT NOT NULL DEFAULT '[]',
 state TEXT NOT NULL CHECK(state IN ('open','published')),
 updated_at TEXT NOT NULL
);
CREATE INDEX daily_drafts_owner ON daily_drafts(owner,state,updated_at);
