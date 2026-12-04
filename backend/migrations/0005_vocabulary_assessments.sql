-- Separate from student_records: assessments never enter practice or homework stats.
CREATE TABLE vocabulary_assessments (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id),
  state_json TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX vocabulary_assessments_student ON vocabulary_assessments(student_id, started_at DESC, id);
