# Diagnostic Quick v1

Apply 0011 via the usual D1 migrations. Keep QUICK_ENABLED unset until review of QK01.md. Generate a separate shared worker secret QUICK_SECRET. Use HTTPS POST /internal/diagnostic with Authorization Bearer and JSON, without browser Origin. For a controlled pilot set QUICK_ENABLED to 1 only after both sides have been verified. Roll back by disabling creation in the questionnaire first. Keep the service available for existing attempts and pending results before disabling it. No historical data migration.

- start takes mode diagnostic_quick_v1, form QK01, attempt UUID, ownerHash (server digest of per-attempt capability), optional excluded terms. Same owner and attempt resume the frozen selection. Only anonymous sessions are currently started by the questionnaire. Unknown training history is labelled.
- resume, answer, finish, result also require assessmentId. Answer takes requestId UUID, zero-based index and option 0–3 or null. Retry with the same ID and payload. Finish takes confirmed progress as index. The questionnaire freezes submission progress and should request finish before result.
- students and history (studentId) are teacher-only via the authenticated gateway. History returns completed adaptive-readiness-v3 records only. Never expose this service secret or pass through results to the student.
- Anonymous sessions expire in 30 days. The existing scheduled handler removes expired rows while enabled. No integration with homework, training or notification tables. The client archives finished results separately.
- Example teacher evidence after one correct and one skip with early finish is high correct 1, answered 1, planned 4. No band estimate. The fixed pilot needs human review. Re-run node scripts/review-quick.mjs if source revisions change and increment the form ID.

The fy-v1 policy independently permutes each selected item after substitutions. Answers use zero-based displayed positions. Replay the frozen state even after a flag change. QUICK_SHUFFLE=off affects new attempts only. Sessions without strategy retain their stored standard mapping. Questionnaire integration and manual review remain required before enabling.

## V1.2.2 candidate

This branch includes #39 and extracts only the QK01 display permutation, its configuration, audit generator and tests from #40 (a0e5655). Keep #40 scheduling, reporting and 0012_task_overview separate. When reconciling that branch retain this combined implementation and remove its duplicate G patch.

The questionnaire defaults to QK01. An explicit QUICK_FORM=QK02 on the questionnaire selects the candidate only for new sessions. QK02 keeps its own option IDs and uses a single shuffle. QUICK_SHUFFLE=off controls new QK01 sessions only. The stored answer mapping is authoritative even when configuration changes. For rollback stop allocation in the questionnaire, then disable new attempts here. Preserve the existing secret, URL, state and compatible scorer. Authenticated existing attempt operations including finish and result continue when allocation is off.

On 2027-01-02 local fixture checks passed: npm test (190 tests), npm run build:teacher-assets under backend, Wrangler deploy --dry-run, all 14 *-browser.cjs suites and browser.cjs. The legacy comparison used GitHub blobs verified against the test's pinned historical Git object instead of local git show. No deployed service or real delivery was used. Compare node scripts/review-quick.mjs and node scripts/review-qk02.mjs with docs/QK01.md and docs/QK02.md. QK02 is pending instructor approval. See the paired Diagnostic PR for T01–T20.
