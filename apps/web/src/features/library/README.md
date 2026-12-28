# Library & import (A1)

Wireframe home, bilingual UI shell, paste import, and stub segmentation preview. No final visual design or Tini assets.

- **i18n:** UI language via `?lang=zh|en` and in-app toggle; does not re-segment body text.
- **Import draft:** `sessionStorage` keeps title/body/body language while switching UI language.
- **Segmentation:** `segmentation-stub.ts` is a placeholder until B1; saves through `LearnerStoragePort.persist_record`.
- **Demos:** Built-in zh/en sample passages; `?lang=en` highlights the English card and links to paragraph `p2`.

Out of scope for A1: A2 routing, A3 practice surfaces, review scheduling, PWA demo timeline (A5).
