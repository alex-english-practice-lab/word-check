-- Additive. Existing records and links remain unassigned.
CREATE TABLE schedules(
 version TEXT PRIMARY KEY, assignment_id TEXT NOT NULL REFERENCES assignments(id),
 config TEXT NOT NULL, created TEXT NOT NULL
);
CREATE INDEX schedule_job ON schedules(assignment_id,created);
CREATE TABLE homework(
 task_id TEXT PRIMARY KEY, version TEXT NOT NULL REFERENCES schedules(version),
 student_id TEXT NOT NULL, assignment_id TEXT NOT NULL, task_day TEXT NOT NULL,
 deadline TEXT NOT NULL, type TEXT NOT NULL, cancelled INTEGER NOT NULL DEFAULT 0,
 UNIQUE(student_id,assignment_id,task_day)
);
CREATE INDEX homework_day ON homework(task_day,student_id);
CREATE INDEX homework_job ON homework(assignment_id,task_day);
ALTER TABLE student_records ADD COLUMN task_id TEXT REFERENCES homework(task_id);
CREATE INDEX record_task ON student_records(task_id);
CREATE TRIGGER stop_homework AFTER UPDATE OF revoked_at ON assignments WHEN NEW.revoked_at IS NOT NULL BEGIN
 UPDATE homework SET cancelled=1 WHERE assignment_id=NEW.id AND deadline>NEW.revoked_at
 AND NOT EXISTS(SELECT 1 FROM student_records r WHERE r.task_id=homework.task_id);
END;
CREATE TABLE report_pending(rid INTEGER PRIMARY KEY, received TEXT);
INSERT INTO report_pending(rid) SELECT rowid FROM student_records;
CREATE TRIGGER report_insert AFTER INSERT ON student_records BEGIN
 INSERT INTO report_pending VALUES(NEW.rowid,strftime('%Y-%m-%dT%H:%M:%fZ','now'));
END;
CREATE TRIGGER report_update AFTER UPDATE OF payload_hash ON student_records BEGIN
 INSERT INTO report_pending VALUES(NEW.rowid,strftime('%Y-%m-%dT%H:%M:%fZ','now'))
 ON CONFLICT(rid) DO UPDATE SET received=excluded.received;
END;
CREATE TABLE report_facts(
 rid INTEGER PRIMARY KEY, student_id TEXT NOT NULL, assignment_id TEXT, kind TEXT NOT NULL,
 record_id TEXT NOT NULL, task_id TEXT, local_day TEXT NOT NULL, updated_at TEXT NOT NULL,
 received TEXT, root TEXT, data TEXT NOT NULL, built TEXT NOT NULL
);
CREATE INDEX report_day ON report_facts(local_day,rid) WHERE root IS NULL;
CREATE INDEX report_student ON report_facts(student_id,local_day,rid) WHERE root IS NULL;
CREATE INDEX report_root ON report_facts(student_id,root);
CREATE INDEX report_coverage ON report_facts(built);
