-- Assignment changes only. Never rewrite the submitted envelope, answers or received timestamp.
CREATE TABLE task_corrections(
 event_id TEXT PRIMARY KEY, actor TEXT NOT NULL, created TEXT NOT NULL,
 student_id TEXT NOT NULL, assignment_id TEXT NOT NULL, kind TEXT NOT NULL,
 record_id TEXT NOT NULL, revision INTEGER NOT NULL, before_id TEXT, after_id TEXT,
 reason TEXT NOT NULL, chain TEXT NOT NULL, reversal TEXT REFERENCES task_corrections(event_id),
 UNIQUE(student_id,kind,record_id,revision)
);
CREATE TRIGGER apply_task_correction AFTER INSERT ON task_corrections BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM report_pending) OR NOT EXISTS(
  SELECT 1 FROM student_records WHERE student_id=NEW.student_id AND kind=NEW.kind
  AND record_id=NEW.record_id AND assignment_id=NEW.assignment_id AND task_id IS NEW.before_id)
  OR (NEW.after_id IS NOT NULL AND NOT EXISTS(
   SELECT 1 FROM homework WHERE task_id=NEW.after_id AND student_id=NEW.student_id
   AND assignment_id=NEW.assignment_id AND cancelled=0))
  THEN RAISE(ABORT,'stale task') END;
 UPDATE student_records SET task_id=NEW.after_id WHERE student_id=NEW.student_id AND assignment_id=NEW.assignment_id
  AND kind=NEW.kind AND record_id IN (SELECT value FROM json_each(NEW.chain));
 INSERT INTO report_pending(rid,received)
 SELECT rid,received FROM report_facts WHERE student_id=NEW.student_id AND assignment_id=NEW.assignment_id
  AND kind=NEW.kind AND record_id IN (SELECT value FROM json_each(NEW.chain));
END;
