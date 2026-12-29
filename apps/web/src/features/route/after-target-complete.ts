import type { SessionSnapshot } from '@recitini/contracts';

import { nextTargetAfterComplete, sessionRoundView } from '../../session/session-round.js';

export type LearnNavigationKind =
  'route_article_done' | 'route_round_done' | 'next_target' | 'route';

export function learnNavigationAfterComplete(snapshot: SessionSnapshot): {
  readonly kind: LearnNavigationKind;
  readonly targetId?: string;
} {
  const view = sessionRoundView(snapshot);
  if (view.articleComplete) {
    return { kind: 'route_article_done' };
  }
  if (view.roundEnded) {
    return { kind: 'route_round_done' };
  }
  if (view.timedSession) {
    const next = nextTargetAfterComplete(snapshot);
    if (next) {
      return { kind: 'next_target', targetId: next };
    }
  }
  return { kind: 'route' };
}
