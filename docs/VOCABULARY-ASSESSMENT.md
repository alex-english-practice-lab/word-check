# Vocabulary Assessment — adaptive evidence pilot v2

## Base and scope

Started from a fresh Windows clone of GitHub main
`50bd046df7a1b5475897f51551dca0daa17104c7` on 2026-12-05. GitHub had no newer
main commit or open PR at the initial check. The separate pre-existing Windows
working directory and synced project sources were not changed.

The existing `/sub-menu` entry, same-app `#assessment` view, student identities,
Worker API, D1 assessment table, teacher history, expiry and revision checks stay
in place. This change does not deploy, migrate a remote database or merge main.

## New sessions: sequential evidence, not vocabulary size

Algorithm: `adaptive-evidence-v2`. Start in the highest available Zipf band and
move through high (≥5), mid (4–5), low (3–4), rare (0–3). These are corpus word-form
frequency bands, not K1–K10 word-family bands or calibrated item difficulty.

- Four consecutive correct answers **in the current band** promote immediately.
  The counters reset when advancing. All-correct sessions take 16 questions.
- An incorrect answer or explicit unknown resets the success streak. Continue
  in the same band to confirm: correct/wrong/correct/correct needs two more
  correct answers (six questions total) to advance, not a mandatory eight.
- Three consecutive incorrect/unknown answers stop. This is a conservative
  review signal, not a diagnosis of a hard ability boundary. No untested lower
  frequency layer is assigned zero or inferred mastery.
- Mixed evidence stops after ten questions in a band. A fourth consecutive
  success on question ten still promotes. The global upper bound is 40.
- If hard quotas leave no usable next item, stop as `insufficient_items`, never
  repeat a word, relax caps, invent fillers or silently treat the band as passed.
- Passing the highest band means only that this bank cannot distinguish further.

Thresholds are product heuristics, not empirically calibrated cut scores. They
are frozen with each session. No assumption that a lower-frequency animal name
is harder than every high-frequency verb is made.

## Content selection

352 unique word forms: the unchanged 256 legacy items plus 96 independently
written, AI-assisted contextual items. See [data audit](ASSESSMENT-DATA.md) for
sources, license boundaries, counts and review limitations.

All legacy animal categories (including birds, insects and animal classification)
map to one `animals` topic. Animals: at most one per band and two per session.
Other coarse topics: at most two per band and six per session. Geography, sports
and academic subjects are coalesced instead of evading caps through subcategories.

Among eligible items, choose the least-used part of speech, then least-used topic
within the band; a frozen shuffled order breaks ties. Parts of speech are legacy
noun, verb, adjective, abstract noun. With the current pools, four-answer passes
cover all four groups; tests also exercise longer mixed paths. This is editorial
coverage, not statistically representative sampling. High-frequency function
words, many senses and productive skills remain missing.

Options are independently shuffled and opaque. Optional short context selects
the intended sense. Neither band, topic, answer mapping, streaks nor correctness
is returned in an unfinished API response. The static frontend imports no bank.
The public source repository still makes this an unproctored practice assessment,
not a secure exam.

## Report and scoring

The server grades individual responses, but v2 has **no** `estimatedRecognized`,
`guessAdjusted`, `samplingRange`, word-family total or CEFR/exam conversion.
Outcome-dependent stopping plus quotas invalidates the previous fixed-sample
expansion; there is no calibrated alternative estimate to substitute.

Each layer reports actual correct/answered, wrong and unknown counts, an observed
sample rate (explicitly not mastery), tested parts of speech and an evidence state:
`promoted`, `consecutive_misses`, `mixed_evidence`, `insufficient_items`, or
`not_tested`. Untested rates are null. Pool counts describe coverage only. Passing
4/4 is never multiplied by pool size or by 1,000. Findings distinguish a bank
shortage from learner evidence. Mobile tables can scroll and are keyboard focusable.

## Persistence, compatibility and isolation

The existing `vocabulary_assessments.state_json` stores the frozen bank snapshot,
reserve order, question/option IDs, policy, queue, counters, answers, decisions,
metadata and report. No migration is needed beyond the existing migration 0005.
Every new item is selected server-side only after an answer is accepted.

Existing revision-conditioned D1 updates preserve concurrent-write protection.
Same-question/same-option retries return current state; changed and out-of-order
answers fail. This also applies to the fourth answer that promotes and to the
last answer that creates the report. Resume never resamples or regrades against a
new bank. Completed reports are immutable. Student ownership, teacher Access,
24-hour expiry, daily start limits and history pagination remain enforced.

`assessment-legacy.js` preserves the original v1 algorithm verbatim. Existing
v1 sessions finish under their frozen fixed-sample rules; historical reports keep
their saved values and render with an explicit legacy label. They must not be
compared with v2 evidence as longitudinal gains. New sessions always use v2.

Assessment records never enter `student_records`, wrong-word reducers, assignment
completion, practice progress or email queues. No teacher-issued assessment links,
assessment emails or new authentication scheme are added.

## Verification on Windows, 2026-12-05

### Local human preview (updated 2026-12-10)

Run `node tests/assessment-server.cjs` and open the printed `/word-check/preview/`
URL. This local-only helper selects the synthetic `assessment-test` identity
through the normal student API, clears a stale Guest choice and opens assessment.
No manual ID entry is needed. Production student IDs are not present in this
ephemeral database. Refresh can resume; stopping the server clears the data.
The helper is implemented only in the local test server, not the production
Worker. `test:assessment-preview-browser` verifies entry, a real answer,
refresh/resume, Guest/stale-identity recovery and practice isolation. That suite
and the original assessment browser suite passed after this change.

- Clean main baseline: 105/105 Node tests passed. Windows Git's automatic CRLF
  conversion initially broke two byte-hash checks; restoring LF checkout bytes
  resolved them. `.gitattributes` now pins LF for text so new Windows checkouts
  retain these source-byte guarantees.
- `npm run test:all`: 114/114 Node tests and all ten browser suites passed using
  the locked Playwright 1.51.1 and Chromium 134.0.6998.35 (build 1161), Node 24.22.3.
  npm 10.9.4 was run through bundled pnpm because no global npm command exists.
- New tests cover immediate promotion, wrong-answer confirmation, mixed-evidence
  cap, consecutive wrong/unknown termination, explicit shortages, animal/topic
  caps, POS coverage, no duplicate words, 100 seeded 36-question paths, JSON
  restoration, immutable retries and in-flight v1 compatibility.
- Browser integration covers `/sub-menu`, identity, 3-answer early stop, 16-answer
  top-tier pass, a lost response on the promotion answer followed by refresh,
  student/teacher reports, practice isolation and route guards. Desktop and
  mobile screenshots were inspected; mobile evidence tables include a scroll cue.
- Teacher assets build and Wrangler 4.156.1 `deploy --dry-run` pass; no upload.
- Actual local workerd + ephemeral D1 now passes on Windows, including all SQL
  migrations, authenticated 3-miss stop, 16-answer promotion, resume/retries,
  history and empty practice/email tables. This resolves the prior host's pending
  local runtime check. It does not validate production infrastructure.
- Frequency extraction is reproducible with wordfreq 3.1.1; source hashes,
  counts and positive frequencies are checked. No production credentials or
  real student records were used.

To repeat from repository root after `npm ci` and `npm ci --prefix backend`:

```sh
npm run setup:browser
npm run test:all
node scripts/build-teacher-assets.mjs
node backend/node_modules/wrangler/bin/wrangler.js deploy --config backend/wrangler.jsonc --dry-run --outdir .wrangler/assessment-test
node tests/assessment-worker.cjs
```

Wrangler resolves the relative outdir above against `backend/wrangler.jsonc`.
The smoke test defaults to `backend/.wrangler/assessment-test/index.js`. Local
loopback access must be permitted. On restricted hosts put `XDG_CONFIG_HOME` and
`WRANGLER_LOG_PATH` in writable task directories; keep `WRANGLER_SEND_METRICS=false`.

## Remaining limits and release blockers

- The expanded bank is **not** a validated vocabulary-size instrument: teacher
  review, distractor piloting, calibration and representative sampling remain.
- The 96 new items are independently authored, not copied from a cleared published
  test bank. Only their actual corpus frequency data has an external source.
  No full K1–K15 bank or general-vocabulary estimate is claimed.
- Legacy Chinese source-question redistribution permission is still unconfirmed;
  this change does not assign a new license to existing content.
- Locked installs reported one high-severity root development dependency finding
  and three backend dependency findings. Dependency upgrades were not mixed into
  this assessment change; audit/review these before release.
- Production deployment, production migration and live-student verification were
  intentionally not performed. Existing alias-only identity limitations and
  assessment retention policy are unchanged.
