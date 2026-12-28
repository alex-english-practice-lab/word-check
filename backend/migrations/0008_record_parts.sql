CREATE TABLE record_parts (
 student_id TEXT NOT NULL REFERENCES students(id),
 record_id TEXT NOT NULL,
 part INTEGER NOT NULL,
 total INTEGER NOT NULL,
 checksum TEXT NOT NULL,
 data TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(student_id,record_id,part)
);
CREATE INDEX record_parts_age ON record_parts(created_at);
