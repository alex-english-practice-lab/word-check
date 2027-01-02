# Diagnostic Quick v1

Apply 0011 via the usual D1 migrations. Keep QUICK_ENABLED unset until review of QK01.md. Generate a separate shared worker secret QUICK_SECRET. Use HTTPS POST /internal/diagnostic with Authorization Bearer and JSON, without browser Origin. For a controlled pilot set QUICK_ENABLED to 1 only after both sides have been verified. Roll back by disabling creation in the questionnaire first. Keep the service available for existing attempts and pending results before disabling it. No historical data migration.

- start takes mode diagnostic_quick_v1, form QK01, attempt UUID, ownerHash (server digest of per-attempt capability), optional excluded terms. Same owner and attempt resume the frozen selection. Only anonymous sessions are currently started by the questionnaire. Unknown training history is labelled.
- resume, answer, finish, result also require assessmentId. Answer takes requestId UUID, zero-based index and option 0–3 or null. Retry with the same ID and payload. Finish takes confirmed progress as index. The questionnaire freezes submission progress and should request finish before result.
- students and history (studentId) are teacher-only via the authenticated gateway. History returns completed adaptive-readiness-v3 records only. Never expose this service secret or pass through results to the student.
- Anonymous sessions expire in 30 days. The existing scheduled handler removes expired rows while enabled. No integration with homework, training or notification tables. The client archives finished results separately.
- Example teacher evidence after one correct and one skip with early finish is high correct 1, answered 1, planned 4. No band estimate. The fixed pilot needs human review. Re-run node scripts/review-quick.mjs if source revisions change and increment the form ID.

The fy-v1 policy independently permutes each selected item after substitutions. Answers use zero-based displayed positions. Replay the frozen state even after a flag change. QUICK_SHUFFLE=off affects new attempts only. Sessions without strategy retain their stored standard mapping. Questionnaire integration and manual review remain required before enabling.
