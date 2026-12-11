# Vocabulary Assessment V4 — UI and diagnostic evidence

Updated 2026-12-11, based on PR #26 head `f3a7617`. The working tree was clean
at the start. PR #26 had no newer commits and no GitHub check runs; validation
is local, not an assertion that GitHub CI passed. No merge or production deploy.

## Scope and versions

V4 is a presentation/evidence revision. The algorithm remains
`adaptive-readiness-v3`. The v1 and v2 engines are untouched, as are v3's
advancement, stopping, sampling, quotas and verdict thresholds. No calibration
claim is made. Recognition still uses four consecutive correct for promotion,
three consecutive misses for stopping, ten per band, and the existing topic/POS
selection. The extension still selects 6 application items and 3 pairs, at most
12 items, with a three-miss stop.

New extension snapshots use `ielts-application-families-pilot-1-display-2` and
`displayVersion: 2`. Context items have explicit `word` fields. `displayKind`
and public `focus` distinguish a word from a sentence; the frontend does not
parse Chinese prompts. Family items share the context layout without exposing
their family or member role. Older v3 context snapshots use a fixed four-entry
display-only source-ID map, never a live answer lookup. Unknown old items fall
back to their own frozen context. Options, answers, order and scoring stay frozen.

Completed reports are read directly from saved JSON, never regraded. Their
status keys are retained; the v4 renderer changes wording and evidence layout.
New completions record actual application/family counts, original recognition
pool size and a rule snapshot/version. Old reports lacking these fields derive
only display counts from their saved observed data. Missing original pool size
is disclosed, not reconstructed from today's bank. Existing 352-word-form pool
and the 24-item extension content remain uncalibrated pilot material.

## Question experience

All questions share label/progress → focal word or sentence → prompt → optional
context → four answers → standalone unknown → submit. Paraphrase/collocation
sentences are not repeated. Desktop answers use two columns; narrow screens use
one. Native buttons, pressed state, visible keyboard focus and wrapping remain.
Submitted answers reveal no feedback. Unsubmitted choices persist through scoped
student storage, validate against the restored question/options, and are removed
after acknowledged submission. Failed requests preserve choices; server retries
remain idempotent. Storage failure remains nonfatal.

## Report order and semantics

1. IELTS Reading Vocabulary Readiness: actual observed fractions, provisional
   status, limited-sample caveat and a real-passage verification suggestion.
2. Recognition: actual four-band path, answered/correct/wrong/unknown, fraction
   plus observed percent, outcome and POS; never assign accuracy to an untested
   tier. Zipf is word-form frequency, not difficulty or K1–K10 families.
3. Application: each dimension's actual/planned count, unknown/wrong distinction,
   and completion; paired-family statistics preserve incomplete pairs.
4. At most three concrete priorities based on observed misses or missing evidence.
5. Folded detailed scope and limitations. Core limitations remain visible above.

The observation-span display is deliberately conservative: at least two leading
adjacent promoted bands, at least four observations in every band, no untested
or quota-limited band, and any remaining measured band must be mixed evidence.
Sparse, inverted, prematurely stopped and untested profiles show no reliable
mastery interval. The displayed span describes continuous observed advancement,
not a confidence interval or a vocabulary total. Actual promotions remain visible
even when no span is justified.

## Verdict audit: thresholds unchanged

The frozen policy is named `readiness-heuristic-v3-original`. Evaluation order:

| Existing rule | Minimum evidence and outcome |
| --- | --- |
| Support needed | At least 3 actual application responses, correct fraction ≤ 1/3 |
| Conflict | All 6 application responses, ≥5 correct, but high-frequency recognition has at least 3 responses and ≤1/3 correct: inconclusive |
| Supported sample | All 6 application responses, ≥5 correct, at least 1 per dimension, high/mid promoted, all 3 pairs complete and ≥2 pairs correct on both members |
| Gaps observed | Other completed application profiles; missing family evidence remains explicitly missing |
| Inconclusive | Remaining incomplete application evidence |

Missing questions do not enter numerators/denominators. Pairs count once. Three
early extension misses can support a cautious difficulty observation while each
two-item dimension is still marked incomplete. One collocation miss with 5/6
applications may retain the original supported-sample status; the missed item
is nevertheless explicit and generates a targeted recheck. This is not a claim
of reliable mastery. No threshold was changed merely to match new wording.

## Reproducible simulated paths

`node tests/assessment-scenarios.cjs` writes JSON reports. Cases use deterministic
sampling. None are real student results. The expected original status is checked
in tests, alongside the unchanged policy values.

| Case | Recognition + application + family = total | V3 status retained | Main V4 evidence/action |
| --- | --- | --- | --- |
| all_correct | 16 + 6 + 6 = 28 | enough | No observed application errors; verify transfer to a real passage |
| one_collocation_error | 16 + 6 + 6 = 28 | enough | Collocation 1/2; targeted recheck despite overall supported sample |
| application_difficulties | 16 + 6 + 6 = 28 | needs_support | Context 0/2, collocation 0/2; review these specific tasks |
| family_incomplete | 16 + 6 + 3 = 25 | borderline | Zero complete pairs, three incomplete; supplement evidence, not three failed families |
| foundation_conflict | 3 + 6 + 6 = 15 | inconclusive | High-frequency recognition conflicts with application; recheck |
| all_unknown | 3 + 3 + 0 = 6 | needs_support | Three actual application unknowns; unasked items/families remain untested |
| rare_mixed | 22 + 6 + 6 = 34 | enough | High through low promoted; rare mixed; descriptive observed span only |
| low_mixed | 18 + 6 + 6 = 30 | enough | Rare never tested; no reliable interval despite earlier promotions |
| forty_four | 32 + 6 + 6 = 44 | enough | Four 8-item promotion paths; total 44 is a path, not a fixed test length |

## Teacher audit and security

The existing student/teacher report renderer is shared; both use the exact saved
report. Teachers can additionally request
`GET /api/teacher/assessments/:id?studentId=...`, behind `requireTeacher`.
Unfinished tests return 409. Completed reviews include only submitted frozen
questions, all choice text, student choice, correct answer and response outcome,
plus frozen policy/version. The endpoint checks the requested student's record;
it does not expose unanswered extension items or the reserve pool. Student
routes/history never include the review payload. UI fetches review on demand.
Wrong responses are evidence to investigate, not an automatic diagnosis of why
the student failed. Practice, assignment and email routes/tables are unchanged.

## Validation and artifacts

Final results: `npm test` (133 tests) and `npm run test:all` (all 12 browser
suites) pass. Teacher Assets Build, Wrangler Dry Run and real local workerd/D1
checks pass. The actual Windows preview was separately tested without entering
an ID, through save/reload, extension, final report and screenshot gallery.
An initial browser failure found the teacher-review route in the wrong routing
branch; it was corrected and the full suite rerun successfully. No remaining
implementation/test blocker was observed.

- Node tests cover unchanged rules, nine paths, counts, missing data, interval
  guards, immutable historical reports, old v3 display fallback and in-flight
  frozen alternative policy values.
- Browser coverage includes all question types at 1280/390/320 widths, keyboard
  selection, draft restore, pressed state, no page overflow, repeated-submit
  protection, lost-response retry at promotion/transition/application/completion,
  report ordering, visible recognition, matching student/teacher report data and
  authorized teacher review. Existing v1/v2 engine tests remain.
- Build, dry-run and local workerd/D1 checks exercise saved counts and reports,
  history, retries, resume and isolation from practice/email statistics.
- `ASSESSMENT_CAPTURE=before|after node tests/assessment-visuals.cjs` captures
  context/paraphrase/collocation/family/report at desktop and mobile widths into
  `test-artifacts/v4/`. Before images were captured before edits; after images
  reflect final UI. They illustrate layout, not identical random questions.
- `test-artifacts/v4/simulated-reports.html` contains all nine rendered reports;
  `simulated-reports.json` contains the underlying observed data.
- `test-artifacts/v4/review.html` groups all 20 before/after screenshots. Logs:
  `test-all-final.log` and `wrangler-final.log` in the same artifact directory.

Independent teacher review, student calibration, representative sampling of
English families and formal measurement validation remain outstanding. No audio,
productive vocabulary or full-passage reading assessment was added. Automated
keyboard/semantic checks are not a substitute for a live screen-reader user test.
