CREATE TABLE record_changes (
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 student_id TEXT NOT NULL,
 kind TEXT NOT NULL,
 record_id TEXT NOT NULL,
 UNIQUE(student_id,kind,record_id)
);
CREATE INDEX changes_student_seq ON record_changes(student_id,seq);
CREATE INDEX progress_by_job ON student_records(student_id,assignment_id,kind);
CREATE TRIGGER record_inserted AFTER INSERT ON student_records BEGIN
 INSERT INTO record_changes(student_id,kind,record_id) VALUES(NEW.student_id,NEW.kind,NEW.record_id);
END;
CREATE TRIGGER progress_updated AFTER UPDATE OF payload_hash ON student_records
WHEN OLD.payload_hash<>NEW.payload_hash BEGIN
 DELETE FROM record_changes WHERE student_id=NEW.student_id AND kind=NEW.kind AND record_id=NEW.record_id;
 INSERT INTO record_changes(student_id,kind,record_id) VALUES(NEW.student_id,NEW.kind,NEW.record_id);
END;
INSERT OR IGNORE INTO record_changes(student_id,kind,record_id) SELECT student_id,kind,record_id FROM student_records ORDER BY rowid;
