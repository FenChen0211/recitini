# A4.1 storage scope (contracts)

## Added in 0.1.1

- `LearnerSaveRecord.recallResults` — append-only recall history for adapters that do not run review scheduling (B3).
- `StorageConflictCode.article_not_found` — draft save when the article record does not exist yet.

## Intentionally out of A4.1 adapters

Adapters must not compute proficiency, Leitner tiers, cloze selection, demo timelines, or SQLite/HTTP transactions. `commit_recall` only deduplicates and appends to `recallResults` without changing `paragraphReviews`, `mastery`, or `tokenFirstAttempts`.

## Possible follow-up (not in A4.1)

- Dedicated `import_article` command if `persist_record` proves too heavy for import-only flows.
- Partial record patch commands once session and analytics writers are split.
