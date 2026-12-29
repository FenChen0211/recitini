# B2 / B3 handoff

Import types from `@recitini/contracts` and synthetic cases from `@recitini/contracts/fixtures` in tests only. The engine entry points in `@recitini/review` are placeholders. Replace them with pure functions before connecting the UI. The rule versions `b2-0` and `b3-0` do not change the persisted learner schema.

## B2 selection

Call `selectClozeTargets(request)` for each case in `B2_MAIN_SAMPLE_FIXTURE` and `Object.values(B2_SPOT_CHECK_FIXTURES)`. Compare target IDs in source order, roles, reasons, counts and spotCheckApplied. Ignore fixtureLabel and optional diagnostic scores. The caller builds ClozeBlankSpec from the selected positions and source text. Pass deterministicTest only in tests.

The repeated main question keeps B+C. With a protected B, 0.09 still keeps B+C. With B recently correct, 0.09 selects A+C and 0.10 keeps B+C. C always occupies the coverage slot.

## B3 scheduling

For each case in `Object.values(B3_ACCEPTANCE_FIXTURES)`, assert `expect(settleParagraphReview(request)).toMatchObject(expected)`. Inputs contain the previous row when available. Expected rows are partial so generated state IDs and localized feedback keys can vary. Return a messageKey and parameters for translation by the UI.

Use UTC as the fixture timezone. Freeze reading eligibility and the promotion time check at test start. In justRead and recovered the text was hidden at 10:00 UTC. A successful warm-up can leave the paragraph weak and still due. A fresh eligible test at 10:30 can promote it. In beforeEightHours the threshold passes during the test, too late for promotion.

Run `B3_STORAGE_FIXTURES` against each adapter separately. Replay a saved response by operation and round ID without invoking B3 again. Unconfirmed errors can record cycle evidence but cannot settle the schedule.

## JSON copies

Run `pnpm --filter @recitini/contracts test` to check the JSON copies. To refresh after editing the TypeScript cases, set `RECITINI_WRITE_FIXTURES=1` for that command only. Review the generated diff before committing.
