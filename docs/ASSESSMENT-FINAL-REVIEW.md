# Vocabulary Assessment — final quality review

2026-12-11. Based on PR #26 head `6e50feaa9f228c7ef465f860ee90570ef83da70b`.
Remote branch and local checkout agreed before edits; main remained `50bd046`.
No main overwrite, PR merge, production deploy, remote D1 migration or real email send.

## Question quality

See [the full item audit and change list](assessment-data/QUESTION-QUALITY-AUDIT.md).
All 352 recognition targets were reviewed for semantic risk and checked structurally;
the 96 independent items and 24 application/family candidates have individual semantic
notes. This was AI-assisted editorial review, **not independent human teacher sign-off**.
Automatic tests do not establish semantic validity.

46 items changed: 41 legacy overlays (31 contextual/meaning fixes, plus 10 weather
adjective metadata fixes), 3 independent gloss corrections and 2 application revisions.
The identified Blocking issues were elk (British/American competing meanings), canoeing
(Chinese umbrella-category distractor) and equestrian (adjective translated as sport noun).
All three have documented fixes. app_4 now compares the beginning and end of the decade;
app_8 uses natural sentence alternatives for conduct/fund/review/publish research.
plausible, implicit and reify have the requested precise glosses.

Content is versioned in new frozen snapshots, including per-item contentVersion/revision.
The original daily practice source and all measured frequency entries are byte/hash checked
against the pre-review commit. The word-form frequency bins remain 38/129/143/42.
No sense-frequency, difficulty calibration or vocabulary-size data was invented.
Corrected POS affects only new sampling under the existing balancing rule.
Historical questions, options, answers, rules and reports are never rewritten or regraded.

## Student and teacher views

`student-summary-v2` projects saved facts only: completion time, actual total,
recognition correct/answered, application correct/answered and family both-correct,
completed/planned counts. Student report/history APIs contain no diagnostic prose,
answer key, tier table, learning suggestions or readiness verdict.

The page shows the title, completion state, three score cards, one family line and
history/return controls. Incomplete pairs never enter the score denominator:
`0/2 组两词均答对（已完成 2/3 组）`; no completed pairs displays
`尚无完整配对（已完成 0/3 组）`. Legacy versions show untested fields honestly.
No automatic praise, criticism, long limitations, save-confirmation paragraph or advice.
Basic scope remains before starting the assessment.

The teacher still receives the complete V4 report, original readiness rules, tier
evidence/path, applications, family details, teaching priorities and authenticated
submitted-item review. Review now shows source ID, content version and item revision.
Both views derive counts from the same saved report, with tests independently counting
the submitted answers and completed pairs.

## Completion notification

Reused the existing independent Assessment outbox and Resend transport. No new queue
or migration was introduced. The D1 trigger records the completion snapshot atomically;
only a confirmed successful completion schedules delivery. Teacher email is a brief
confirmation: name, assessment ID, actual counts, completed/planned pairs, persisted
completion time in America/Vancouver and Asia/Shanghai and the protected dashboard link.
No diagnostic narrative or automated learning advice is copied into the email.

The dashboard URL is the public route on the Worker origin already in student-config.js;
it contains no login token. Access authorization remains required. Provider acceptance
still does not prove inbox receipt. Pending retries preserve the first frozen body,
recipient and idempotency key. The 23-hour unknown-outcome guard remains; no exact-once
external delivery claim is made. Historical completed rows are not backfilled.

## Verification

Executed on Windows using the bundled Node runtime and pinned npm 10.9.4 launcher:

| Check | Actual result |
|---|---|
| `npm ci` | Passed; existing Playwright advisory recorded below |
| `npm run setup:browser` | Passed |
| `npm test` | 150 tests passed after adding the source/frequency integrity assertion |
| `npm run test:all` | Passed: 149 tests at invocation plus all 13 browser suites; the later integrity assertion was also run independently and in the final 150-test unit run |
| Teacher asset build | Passed |
| Wrangler deploy **--dry-run** | Build passed, no deployment |
| `node tests/assessment-worker.cjs` | Actual local workerd + D1 passed; outbound Resend request intercepted with a mock response |
| Offline artifact | Four embedded images and mock email, desktop/mobile reviewed; no server needed |

Coverage includes progression, extra confirmation after errors, termination, theme quotas,
POS balance, partial pairs, ten report paths, all seven named polysemous contexts rendered,
lost response and disconnect retries, refresh/unsubmitted-choice restore, student ownership,
teacher authorization, original practice/assignment flows, V1/V2/V3 history and frozen
pre-review questions. Browser sizes include 1280, 390 and 320 pixels.
Notification tests cover transaction rollback, no unfinished notification, no backfill,
duplicate completion, concurrent claims, retry scheduling, stable provider keys/payloads,
lost delivery acknowledgements, time zones, clock skew and email failure isolation.

Local artifacts under `test-artifacts/final-review/` (ignored from Git):

- `FINAL-review.html`: self-contained offline screenshots and mock completion email.
- `student-desktop.png`, `student-mobile.png`, `teacher-desktop.png`, `teacher-mobile.png`.
- `student-scenarios.html`: ten paths including early stop and partial family completion.
- `completion-email.html` / `.txt`: simulated identity, no live message sent.
- `npm-ci.log`, `setup-browser.log`, `npm-test.log`, `test-all.log`, `worker-build.log`, `worker-test.log`.

Rebuild the offline review after browser tests with `node scripts/build-assessment-review-artifact.cjs`.

## Open limits

- Independent human teacher review and learner calibration remain undone. Few items,
  root clues and easy/grammar-assisted distractors limit interpretation. See each audit
  note; neither a total vocabulary estimate nor IELTS score prediction is justified.
- Live Resend delivery, real inbox receipt, production Access and remote D1 rollout
  were not tested. These local/mock results are not production acceptance.
- `npm audit` reports the pre-existing **Playwright 1.51.1** development-tool advisory
  [GHSA-7mvr-c777-76hp](https://github.com/advisories/GHSA-7mvr-c777-76hp): browser
  download certificate authenticity checking, fixed in 1.55.1. No package versions were
  changed in this assessment-content/UI review. A separate test-tool upgrade remains open;
  the complete audit output is in `test-artifacts/final-review/npm-audit.json`.

The branch remains a draft for review; merge and production rollout require a separate decision.
