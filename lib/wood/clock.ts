import type { SessionSegment } from '../data/types';

/**
 * How fast the scene runs during a break, against focus: a crawl, so the sea
 * is resting rather than frozen.
 */
export const BREAK_PACE = 0.3;

type Segment = Pick<SessionSegment, 'kind' | 'seconds' | 'startedAt' | 'targetSeconds'>;

/**
 * The scene clock at the moment focus reached `f`. An animal arrives on a
 * focus second (nothing new comes during a break) but lives on the scene
 * clock, so it needs to know where the scene was when it came.
 */
export function sceneAtFocus(segments: readonly Segment[], f: number): number {
  let focus = 0;
  let rest = 0;
  for (const seg of segments) {
    if (seg.kind === 'break') {
      rest += seg.seconds;
      continue;
    }
    if (focus + seg.seconds >= f) return f + BREAK_PACE * rest;
    focus += seg.seconds;
  }
  // Past every closed block is the stretch on the clock. A break adds no
  // focus, so every closed break came before this point.
  return f + BREAK_PACE * rest;
}
