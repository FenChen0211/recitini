# Learner storage adapters (A4.1)

In-memory and IndexedDB implementations of `LearnerStoragePort`. This layer only:

- stores `TextDocument` records and `SessionSnapshot` drafts,
- appends raw `RecallResult` rows,
- enforces progress version, instance generation, and operation de-duplication,
- serializes read-check-write under per-article locks and commits record + operation receipt atomically,
- routes focus drafts to `focusSnapshot`, guided drafts to `learningSnapshot`,
- deletes every content-version row after validating `progressVersion` on the canonical (highest `contentVersion`) record.

It does **not** run review scheduling, scoring, cloze selection, demo history synthesis, SQLite, or HTTP transactions.

Contract notes: `packages/contracts/docs/a4-1-storage-scope.md`.
