# Session flow (`apps/web/src/session/`)

Pure functions for practice flow orchestration. **No storage I/O** and no grading formulas from `packages/review/`.

| Module                                       | Role                                                                 |
| -------------------------------------------- | -------------------------------------------------------------------- |
| `session-planner.ts`                         | Timed round queue, budget presets, pause markers, per-type estimates |
| `cloze-wireframe.ts` / `recall-wireframe.ts` | Wireframe generators until B2/B3 ship                                |
| `complete-recall-step.ts`                    | `commit_recall` + guided step completion helper                      |

## SessionPlanner (skeleton)

- Maps wireframe `targetId` values to `QuestionType` and default durations (30 / 40 / 90 s).
- `buildRoundQueue` selects a **contiguous prefix** of incomplete route targets that fits the remaining budget.
- Unlimited budget (`budgetSeconds: null`) keeps the full pending queue (guided route today).
- `markPaused` / `clearPaused` update `SessionSnapshot.pausedAtUtc` only; pages persist via existing draft saves.

**Wired in A3.2:** budget presets on `RoutePage`, round queue + remaining time, save & exit / resume from home, per-question duration applied via `applyQuestionDuration`.

**Not wired yet:** B3 focus queues or B5 personal median estimates.
