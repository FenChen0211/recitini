# Learning route (A2)

Wireframe learning path: nine steps for each built-in demo (the first paragraph has only one sentence), ten for the alignment fixture with three sortable paragraphs, paragraph and sentence sorting practice, skip-without-completion, and continue-from-home via `learningSnapshot`.

- **Route builder:** `wireframe-route.ts` (paragraph/sentence sort, cloze, recall wireframe steps).
- **Persistence:** `save_draft` on the first completed practice step (no background route init); bootstrap `persist_record` on first open for demos.
- **Session planner:** `src/session/session-planner.ts` (timed queue skeleton; not wired to pages yet).
- **Out of scope:** B1 real segmentation, B2 judgment, B3 scheduling UI.
