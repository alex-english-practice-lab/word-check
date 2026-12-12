# Vocabulary Assessment V5 — student summary and completion notification

Current final review: [question audit, objective student results and verification](ASSESSMENT-FINAL-REVIEW.md). The V5 feedback/advice design below is historical and is superseded by the final student-only score view.

Based on PR #26 head `dfd666a`; local checkout was clean. No assessment bank,
question count, sampling, advancement, stopping or grading policy changed.
Development is split into student projection/UI, completion notifications, and
integration/tests. No production deployment, remote migration or merge performed.

## One saved result, distinct views

`assessment-summary.js` reads the final saved report; it never calls an assessment
engine. Student start/retry/detail/answer/history routes return the explicit
`student-summary-v1` projection, not full diagnostic JSON. It contains completion
time, total responses, observed recognition/application counts, a specific
observation, one practice action and a short limitation. No bands, grading
thresholds, family-member details, teacher review, mail recipient or API secrets
are included. Adding `?view=teacher` cannot alter authorization or projection.

`renderStudentSummary` replaces the full report on the student page, only after
the response confirms completed status, a server completion time and a saved
summary. Lost final responses retain the question/retry path until recovery.
The three metrics exclude vocabulary-size estimates and percentage gauges. When
family questions were answered, a short note explains their inclusion in the
total. Incomplete/early-stop evidence gets neutral wording, not invented praise.
Observed successful dimensions are described only as this sample's two correct
responses. Only one action is shown.

`renderTeacherReport` retains the V4 full diagnostic renderer; teacher endpoints
still require Access authorization. Historical V1/V2/V3 completed JSON is never
regraded or replaced. Student histories receive an observed-count summary even
when an old version did not measure application (displayed as untested). Teacher
historical detail and submitted-item review remain available. Teacher, student
and email counts all originate from the same completed snapshot.

## Transactional notification outbox

Migration `0006_assessment_notifications.sql` creates a separate
`assessment_notification_outbox`, with primary key
`(assessment_id, notification_type)`; type is `completion-v1`. Its foreign keys
reference `vocabulary_assessments` and `students`, never `student_records`.

An `AFTER UPDATE OF completed_at` trigger inserts only on NULL → completed, when
the frozen JSON has a report and matching completion time. The same SQLite/D1
statement persists the final answer and notification snapshot. Failure to insert
the outbox rolls back that statement; the UI cannot show a successful completion.
It captures student ID/name at completion, server completion time and report JSON.
The queued timestamp is independently generated in UTC by D1.

There is no migration backfill or INSERT-history trigger. Existing completed
records never notify on read, refresh or retry. Previously in-progress sessions
completed after this migration do create a new completion event. New events are
recorded even if email is disabled/unconfigured; they stay queued and become
eligible when configuration is enabled. This is not a historical-report backfill.

Only a successful new completion invokes the immediate delivery hook. Identical
retries return the saved result without invoking it. D1 may include the trigger
insert in its change count, so the primary-key optimistic update accepts a
positive count rather than requiring exactly one. The real local Worker test
caught and verifies this distinction.

## Shared Resend delivery and failure recovery

The existing `email-report.js` configuration, sender defaults, provider endpoint,
transport, error redaction and retry-delay function are reused. Practice emails
retain their existing table and flow. The existing five-minute scheduled handler
processes both queues independently using `Promise.allSettled`.

- `REPORT_EMAIL_ENABLED=true` enables delivery.
- `RESEND_API_KEY` is a Worker secret; it never reaches student or teacher JSON.
- Recipient uses `REPORT_TO_EMAIL`, falling back to `TEACHER_EMAIL`.
- Sender uses `REPORT_FROM_EMAIL`, with the existing Resend onboarding default.
- No real address is hardcoded in public JavaScript.

A guarded two-minute lease and unique lease token serialize senders. Stale senders
cannot overwrite a newer sender's result. The first configured attempt freezes
the exact provider payload, including sender and recipient, before sending; a
name/configuration change cannot create a different payload under the same key.
The key is `word-check/assessment/` plus a SHA-256 digest of assessment ID and type.
The HTTP timeout is 15 seconds. Failures retain the completed assessment and a
pending outbox with backoff. Expired leases are recoverable by the scheduled task.
Fresh, unattempted events can be claimed immediately despite minor database/Worker
clock skew; attempted events still respect backoff.

Resend documents a 24-hour idempotency retention window. Automatic retries stop
at 23 hours after the first provider attempt and mark `needs_review` rather than
risk a late duplicate after an unknown result. The teacher must then check provider
logs and the saved event; this release does not add a manual resend button or
silently change the idempotency key. External exactly-once delivery is not claimed.
A success records provider ID and the time the API accepted the email, not proof
that the recipient's inbox received/read it. Errors are redacted before storage/logging.

Teacher records show Pending, Sent, Retry Pending, Failed/manual review, Disabled,
Not Configured, historical/no-backfill, or not-yet-completed. Notification status
is separate from assessment completion. Configuration status is visible in the
teacher panel. Students neither wait for email acceptance nor see delivery errors.

## Email and time semantics

The email is a compact completion confirmation: completion-time student name,
assessment UUID, saved status, total, observed recognition/application counts,
paired-family counts, brief observation/action and a reference to Teacher Dashboard.
It includes no student token, teacher credentials or individual answer key. There
is no result-bearing URL. Teacher detail continues to require Access.

The body uses the frozen `completedAt` / `completed_at`, not the client clock,
queue time or send time. UTC ISO timestamps remain separate:

- `completed_at`: final server completion persisted with the report.
- `notification_queued_at`: event insertion time.
- `email_sent_at`: provider acceptance time.

Formatting uses `Intl.DateTimeFormat` with `America/Vancouver` and `Asia/Shanghai`,
never a fixed UTC−8 offset. Tests cover the 2025 fall-back, 2026 spring transition,
Shanghai date rollover and current Vancouver rules. B.C. adopted permanent daylight
time after March 8, 2026, so expecting another Vancouver fall-back in November 2026
would be wrong. Node's tested timezone data is 2026e; local workerd email formatting
is also compared with the named-zone result. Validate deployed runtime timezone
data during staging verification.

References checked during implementation:

- [Cloudflare D1 SQL and transaction behavior](https://developers.cloudflare.com/d1/sql-api/sql-statements/)
- [Resend idempotency window and payload consistency](https://resend.com/changelog/idempotency-keys)
- [B.C. official time-change announcement](https://news.gov.bc.ca/releases/2026AG0013-000209)

## Verification and artifacts

The full local run passed 145 Node tests and 13 browser suites. The teacher
assets build, Wrangler dry run and local workerd/D1 integration passed. A
separate mobile check opened the local preview without an ID, saved an answer,
reloaded and resumed, and finished with a six-response student summary. Teacher
history labels completed tests by completion time and distinguishes the time
the provider accepted the email.

Automated coverage includes projection privacy across all student endpoints,
unchanged legacy grading, positive/mixed/early feedback, actual counts, teacher
detail, atomic rollback, no historical backfill, completion-only notification,
duplicates/concurrency, frozen content/recipient/key, simulated provider failures,
lost acknowledgement, lease fencing, scheduled recovery, expiry guard, redaction
and named-zone timestamps. The browser simulates provider failure and verifies
that students still finish while teachers see Retry Pending.

Local integration uses the bundled Worker in real workerd with local D1. Resend
outbound traffic is intercepted by an in-process provider stub; no request goes
to the real service. This checks Worker-origin notification delivery, saved provider
ID and timestamp, and outbox behavior on D1. It is **not production Cloudflare D1
or real Resend/inbox integration**.

Generated artifacts under `test-artifacts/v5/`:

- `student-desktop.png`, `student-mobile.png`: completed student summary.
- `teacher-desktop.png`, `teacher-mobile.png`: full diagnostic and retry status.
- `all_correct-*`, `all_unknown-*`, `one_collocation_error-*`: representative views.
- `student-scenarios.html`: nine simulated student summaries.
- `completion-email.html`, `completion-email.txt`: simulated email, never sent.
- `test-all-final.log`, `wrangler.log`: full regression and dry-run logs.

Reproduce with `npm test`, `npm run test:all`, the teacher-assets build, Wrangler
dry-run, then `node tests/assessment-worker.cjs`. The browser suites regenerate
screenshots and the sample email. None requires production credentials.

## Rollout boundary and remaining checks

Only after separate deployment approval: apply migration 0006 to the intended
environment before deploying this Worker; retain existing Access protection and
five-minute cron; configure/verify the existing report-mail secrets and a permitted
Resend sender. Use a designated staging student and teacher inbox to validate
actual delivery, recipient, provider ID, timezones and retry visibility. No secrets
were read, remote migrations applied, real emails sent or production deploys made
in this development run.

Do not remove the outbox to roll back UI code: unsent events and audit history must
be preserved. Independent item review, student calibration and formal measurement
validation remain outstanding from earlier versions. V5 changes presentation and
notifications, not the validity of the assessment.
