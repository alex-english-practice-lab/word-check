# Quick Assessment implementation

## Repository audit and integration

Base: `alex-english-practice-lab/word-check`, main `cc045fa`. This repository
has a buildless static student frontend, a separate Cloudflare Worker with D1,
student bearer sessions and teacher Cloudflare Access authentication. Its
`student_records` kinds (`check`, `daily`, `session`) feed practice progress,
assignments and optional completion email reports. Existing assignments use
short server-stored tokens; none of these formats is changed.

There was no `/sub-menu` route in main. The user confirmed adding one. The new
`sub-menu/index.html` redirects to the original app's `#sub-menu` panel; it works
under GitHub Pages' `/word-check/` prefix. The menu opens `#assessment` in the same
app shell. It is intentionally absent from the main page. No separate app,
Site, service, hosting configuration or production deployment was created.

## Implemented behavior

- Quick Assessment only: 32 initial questions, 0–13 follow-ups, 45 maximum.
- Four unchanged Chinese options, independently shuffled per question, plus an
  explicit “不认识 / 不确定”. The student must select before submitting.
- Uniform sampling without replacement within each actual Zipf frequency bin;
  initial question order is shuffled across bins. Question/option IDs are opaque.
- After the complete first stage, append up to four previously unsampled items
  from a layer with accuracy strictly between 20% and 90%, or a lower-frequency
  comparison layer at least 25 percentage points above it. Insufficient pool
  capacity caps follow-ups; no repeated questions or invented fillers.
- No per-question correctness, score, answer key or frequency label is returned
  during a session. The server grades against a frozen snapshot.
- Per-answer persistence, refresh/resume through history, idempotent starts and
  answer retries, explicit rejection of changed answers and out-of-order answers.
- Named students reuse the existing identity controller and token. Guest testing
  is not implemented. Offline/unconfigured service has a visible retryable error.
- Student history and teacher profile history with pagination and complete
  per-layer reports. Teachers see these separately from assignment records.

## Estimates and uncertainty

The maximum scope is **256 existing question-bank word entries**, not 10,000
word families. See [data audit](ASSESSMENT-DATA.md). Every introduction/report
discloses that this pilot is uncalibrated and is not total English vocabulary.

Only the fixed initial stage contributes to the estimate. If layer j contains
M_j eligible entries and the initial sample has n_j answers with c_j correct:

`raw = sum(M_j * c_j / n_j)`

The sensitivity estimate for four-choice guessing is
`sum(M_j * max(0, (c_j - w_j/3) / n_j))`, where w_j excludes explicit unknowns.
Unknown counts as zero, with no additional wrong-answer penalty. It is a
heuristic, not a calibrated correction for partially informed guessing.

Both counts are rounded to tens and clamped to [0, 256]. The final ceiling may
display the exact bank capacity (256). Counts should not be compared across
bank versions or used as validated longitudinal gains.

The displayed sampling range is the sum of pool-weighted per-layer 95% Wilson
endpoints, rounded outward to tens and clamped to the bank capacity. It is
explicitly labeled a sampling-variation reference, **not** a simultaneous or
general-vocabulary confidence interval. It does not model bank selection bias,
finite-population corrections, item dependence or learner guessing behavior.
Follow-ups appear in diagnostic rates, never in the primary estimate/range, to
avoid using adaptively selected observations as a fixed sample.

The report flags high performance across every layer as approaching this bank's
ceiling. Layer inversions and low scores lead to cautious review suggestions,
not claims of verified vocabulary gaps. Word forms, tested senses and word
families are explained separately. No CEFR or exam-score mapping is made.

## Storage and API boundaries

Apply `backend/migrations/0005_vocabulary_assessments.sql` to a local/staging D1
before exercising this version. It adds only `vocabulary_assessments`, indexed
by student. Each state freezes the selected and reserve questions, options,
answer mapping, bank metadata, submitted answers and eventual report. Historical
reports do not re-grade against later content. Sessions expire for new answers
after 24 hours; completed reports remain readable. Starts are limited to ten
per student per day (an application check, not a distributed abuse guarantee).

| Endpoint | Authorization / payload |
| --- | --- |
| GET `/api/assessment/config` | Public scope metadata, no questions/answers |
| POST `/api/student/assessments` | Student bearer; `{id: client UUID v4}` for idempotent start |
| GET `/api/student/assessments?before=…` | Student bearer; own history, 20 per page |
| GET `/api/student/assessments/:id` | Owner only; current question or completed report |
| POST `/api/student/assessments/:id/answers` | Owner only; `{questionId, optionId}`; null = unknown |
| GET `/api/teacher/assessments?studentId=…&before=…` | Existing signed teacher Access assertion |

The D1 update uses a revision condition to prevent concurrent overwrites. Same
question/option retries return current progress, including when the original
response was lost. Different repeated answers return 409. Existing origin,
body-size, student disablement and teacher-auth rules apply. SQL parameters are
bound. URLs contain routing/session IDs only; answers travel in authenticated
POST bodies. Frontend rendering uses textContent for bank and report strings.

The new records never enter `student_records`, wrong-word reducers, homework
completion or email-report queues. The current alias-only Student ID mechanism
is inherited; knowing another student's alias remains an existing authentication
limitation. Public practice source already contains the reused questions and
answers, so this is not a secure proctored examination.

## Validation and local operation

Normal project commands remain `npm test` and `npm run test:all`. A new
`test:assessment-browser` suite is included in `test:all`. Node 22+ with
`node:sqlite` is required by the repository's existing API tests (the older
package engine floor of Node 20 has not been changed).

For a local interactive assessment, `node tests/assessment-server.cjs` serves
the existing frontend with an in-memory test D1 and prints its local menu URL.
Use Student ID `assessment-test`. This fixture has no production credentials,
does not send mail, and loses data on exit. It is not part of deployment.
The normal static-only local site still needs a configured student service to
perform server-backed assessments; it does not silently fabricate local results.

The teacher asset build includes the report renderer and teacher history script.
No dependency is added to the frontend or Worker. Python/wordfreq are needed only
to regenerate frequency metadata, not to run tests or the application.

## Release limits / not done

- No general English vocabulary-size or word-family estimate: data is insufficient.
- No new licensed full K1–K10 bank or claims of empirical test validation.
- No Detailed Assessment, active-vocabulary testing, teacher-issued assessment
  assignment links, assessment emails, longitudinal charts or automated homework.
- No automatic retention/deletion policy for assessment rows; plan this with
  existing student-data retention before broader rollout.
- No production migration, deployment, remote push, or live-student data access.
- Existing source-question redistribution rights still require confirmation;
  the derived frequency metadata's CC BY-SA license is separately documented.

## Actual verification on 2026-12-02

- Baseline before edits: all 96 Node tests passed.
- Final: all 105 Node tests passed, including nine new assessment tests. They
  exercise corpus provenance, sampling, guessing sensitivity, ceilings, adaptive
  selection, ownership, expiration, idempotence, concurrent conflicts, history
  pagination and separation from practice/email tables.
- All nine existing browser suites passed: original practice, learning,
  learning assignment, progress, student identity, assigned cloud,
  single prompt, teacher management and recurring assignments.
- New assessment browser suite passed: actual `/word-check/sub-menu` redirect,
  named student login, 32-question completion, lost-response retry, refresh and
  resume, student/authorized-teacher reports, practice isolation and route guard.
- Desktop (1280×900) and mobile (390×844) screenshots inspected. Screenshots
  are local ignored files under `test-artifacts/assessment-*.png`.
- Teacher asset build, new frontend syntax checks and `git diff --check` passed.
- Runtime: Node 24.22.3. This host has no `npm` executable, so the same test
  scripts were executed directly with Node. Browser tests used available
  Playwright 1.62.1 and system Google Chrome, **not** the lockfile's Playwright
  1.51.1. Dependency files were not changed. Repeat the standard locked install
  in CI before release.
- Cloudflare execution/build and remote D1 migration were not run. Backend
  integration exercised the real Worker handler against local SQLite through
  the project's D1-style adapter; it does not prove production infrastructure.

## Follow-up verification on 2026-12-03

- Repaired the pre-existing `backend/package-lock.json`: it contained a tool
  truncation header and a missing segment, making it invalid JSON and breaking
  `npm ci`. The original Git commit already contained the corruption. Regenerated
  the lock with Wrangler still pinned to 4.156.1; transitive resolve-uri and semver
  resolve to 3.1.3 and 7.8.6 respectively. Backend clean install now passes.
- Root clean install passes. Ran the actual `npm run test:all` command using
  **Playwright 1.51.1 and its Chromium 134.0.6998.35 (build 1161)**. All 105 Node
  tests and all ten browser suites passed. This replaces the earlier browser
  dependency-version verification limitation. No application dependencies added.
- Built teacher assets and successfully ran Wrangler 4.156.1's `deploy --dry-run`.
  Worker bundle: 485.80 KiB, gzip 67.75 KiB. This command did not upload or deploy.
- Added `tests/assessment-worker.cjs` for a bundled-Worker/local-D1 smoke test.
  It is intentionally separate from `test:all` and needs backend dev dependencies.
  It applies all migrations to ephemeral D1, then checks authenticated starts,
  32 answers, retries, report/history and practice/email table isolation.
  **This check remains blocked, not passed:** the installed workerd runtime
  exits on startup with `ERR_RUNTIME_FAILURE` and an internal-error reference.
  A minimal Worker containing only `fetch(){return new Response("ok")}` fails
  identically with the same local configuration, so no assessment request or
  migration was executed by workerd. This isolates the symptom to the runtime /
  local configuration rather than establishing an application failure.
- Reproduce the pending smoke test from repository root after installing backend
  dependencies and fixing the runtime environment:

  ```sh
  node scripts/build-teacher-assets.mjs
  node backend/node_modules/wrangler/bin/wrangler.js deploy --config backend/wrangler.jsonc --dry-run --outdir /tmp/word-check-worker-build
  node tests/assessment-worker.cjs /tmp/word-check-worker-build/index.js
  ```

- No production credentials, real student records, remote database migration,
  remote push or deployment were used. Full-vocabulary coverage, original
  Chinese-content redistribution permission and calibration remain unresolved.
