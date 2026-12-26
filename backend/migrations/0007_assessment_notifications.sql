-- Only future NULL -> completed transitions create events. No history backfill.
CREATE TABLE assessment_notification_outbox (
 assessment_id TEXT NOT NULL REFERENCES vocabulary_assessments(id),
 notification_type TEXT NOT NULL CHECK(notification_type='completion-v1'),
 student_id TEXT NOT NULL REFERENCES students(id),
 student_name TEXT NOT NULL,
 completed_at TEXT NOT NULL,
 report_json TEXT NOT NULL CHECK(json_valid(report_json)),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sending','sent','needs_review')),
 attempts INTEGER NOT NULL DEFAULT 0,
 next_attempt_at TEXT NOT NULL,
 notification_queued_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 first_attempt_at TEXT,
 lease_until TEXT,
 lease_token TEXT,
 payload_json TEXT,
 provider_id TEXT,
 email_sent_at TEXT,
 last_error TEXT,
 PRIMARY KEY(assessment_id,notification_type)
);
CREATE INDEX assessment_notifications_due ON assessment_notification_outbox(status,next_attempt_at);
CREATE INDEX assessment_notifications_student ON assessment_notification_outbox(student_id);
CREATE TRIGGER assessment_completion_notification
AFTER UPDATE OF completed_at ON vocabulary_assessments
WHEN OLD.completed_at IS NULL AND NEW.completed_at IS NOT NULL
 AND json_type(NEW.state_json,'$.report')='object'
 AND json_extract(NEW.state_json,'$.completedAt')=NEW.completed_at
BEGIN
 INSERT OR IGNORE INTO assessment_notification_outbox
 (assessment_id,notification_type,student_id,student_name,completed_at,report_json,next_attempt_at,notification_queued_at,updated_at)
 SELECT NEW.id,'completion-v1',NEW.student_id,s.display_name,NEW.completed_at,json_extract(NEW.state_json,'$.report'),
 strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')
 FROM students s WHERE s.id=NEW.student_id;
END;
