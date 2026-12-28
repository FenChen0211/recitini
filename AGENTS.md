# Working on Recitini

These instructions apply throughout this repository. Read [README.md](README.md)
or [README.zh-CN.md](README.zh-CN.md) for the learner's perspective.

Recitini is a mobile-first tool for memorizing long passages. Learners put
paragraphs and sentences in order, fill in missing words, then recall whole
paragraphs with progressively fewer cues. They can pause, resume, or focus on
weak passages. Keep the distinction between recent practice and recall on a
later day visible in both the data and the interface.

## Repository layout

The monorepo uses pnpm workspaces. Run `pnpm install`, then `pnpm test` and
`pnpm build` from the repository root. Check package scripts before making
changes. Create only the parts needed for the task. Paths beginning with `src/`
below are relative to `apps/web/`.

| Path                         | Responsibility                                                                         |
| ---------------------------- | -------------------------------------------------------------------------------------- |
| `apps/web/`                  | TypeScript, React and Vite. Compose the app and inject adapters in `src/app/`.         |
| `src/features/`, `src/i18n/` | Library, practice screens, statistics, Tini and localized interface text.              |
| `src/engine/`                | Text segmentation, question generation, answer normalization, grading and differences. |
| `src/session/`               | Plan sessions, advance exercises, handle hints and produce resumable snapshots.        |
| `src/analytics/`             | Aggregate confirmed events for the statistics UI.                                      |
| `src/adapters/`, `src/pwa/`  | HTTP, browser storage, optional speech, installation and cache updates.                |
| `apps/api/`                  | Node.js request validation, SQLite transactions, backups and restore.                  |
| `packages/contracts/`        | Shared commands, data formats, versions and errors.                                    |
| `packages/review/`           | Pure paragraph scheduling, weak status and due queues.                                 |
| `deploy/`                    | Docker Compose and separate preview build configuration.                               |

## Development boundaries

- Keep UI language, passage language and segmentation rules independent.
  Switching UI language must preserve the original text, input and progress.
  Keep English and Simplified Chinese strings in sync. Preserve the original
  text and stable ranges when normalizing answers.
- Keep scoring and scheduling out of React, storage adapters and mascot code.
  Pass in clocks, dates, history and random seeds. The same inputs must produce
  the same question. Update shared contracts, examples and affected callers
  together when changing an interface.
- Self-hosting serves one personal library. The API and SQLite own its state.
  Confirm saves before showing success. If disconnected, retain pending input
  and show the unsaved state. Never silently switch to browser storage.
- Only the preview build ships sample history, reset controls and offline
  practice via IndexedDB. Use the same learning rules in both builds. Resetting
  examples must leave personal texts and progress intact.
- Record confirmed first attempts and answer reveals independently of editable
  drafts. Retrying a request or resuming a question must not duplicate history.
  Discarding a draft must not erase confirmed evidence. Only a completed formal
  paragraph recall can change its review schedule.

## Branches, commits and pull requests

1. Start from an up-to-date `main` and create a short-lived branch such as
   `feat/a1-library`, `fix/review-timing` or `docs/setup`. Never push directly
   to `main`. Preserve unrelated local edits and other contributors' commits.
2. Keep commits focused. Review the staged diff and run relevant checks.
   Push the branch and open a PR against `main`. Describe the change, checks
   run, gaps in testing and AI assistance. Include screenshots for visible UI
   changes and attribution for new dependencies or assets.
3. **Do not immediately merge your own PR or enable auto-merge while waiting.**
   Wait for Codex to finish reviewing the latest commit. If automatic review
   does not start, comment `@codex review` on the PR. Silence, a pending review
   or an unavailable reviewer does not count as a completed review.
4. Check each finding against the requirements and reproduce it where possible.
   Follow the regression checks below for confirmed defects. Fix them on the
   same branch, rerun relevant checks, push the fixes, then comment
   `@codex review` and wait for the new review. Repeat after further changes
   to the PR head.
5. If feedback describes intended behavior or a false positive, no code change
   is needed. Briefly explain why in the thread, cite a test or requirement
   where useful, and resolve the discussion. Handle valid findings separately.
6. Once Codex has reviewed the current head, all discussions are resolved and
   required checks pass, the author may merge under the repository rules.
   A separate teammate approval is optional unless GitHub requires it.
   Agents should merge only when the user authorizes merging.

## Regression checks for review fixes

- Trace the cause and check other paths that share it. For example, if a
  paragraph count is untranslated, check both demo and imported articles
  in both locales. Fix affected paths within the PR scope and flag unrelated
  findings separately.
- For each reproducible defect, add or extend a regression test. Run it
  against the unfixed code first and confirm it fails for the reported reason.
  After the fix, run it in isolation and with the relevant suite. For UI bugs,
  exercise the actual navigation sequence and clean up between tests.
- If automation is impractical, document the reason, manual reproduction
  steps, expected behavior and observed result in the PR.

## Verification

- Use the checks defined in the current checkout. Report what ran and what
  could not run. For documentation-only changes, check links, formatting and
  consistency between the two READMEs. Keep unreleased features labeled as planned.
- For learning changes, add deterministic cases for mixed-language input,
  repeated words, exhausted candidate pools, hints, retries or time boundaries
  as applicable. Distinguish a local calendar day from elapsed UTC time.
- For persistence changes, replay the same fixtures against both storage
  paths. Check duplicate submissions, stale versions and interrupted sessions.
  For UI changes, test narrow screens, keyboard operation and both locales.
- Keep private planning documents, personal agent settings, secrets, local
  databases, backups and real learner content out of commits and test fixtures.

## Code Review Rules

Prioritize concrete regressions. Identify the affected file, the triggering
sequence and the expected result. Check especially for:

- Lost progress, double counting, stale writes or personal data in preview resets.
- A revealed answer counting as independent recall, or same-day repetition
  incorrectly advancing a review interval.
- Segmentation changes that invalidate saved positions or make an exercise
  impossible to finish.
- Duplicated learning rules, hard-coded UI strings, or preview-only data
  leaking into the self-hosted build.

Distinguish observable defects from design choices. Avoid blocking a PR on
personal style preferences or features outside its scope.
