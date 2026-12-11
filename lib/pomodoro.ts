/**
 * Rounds: the pomodoro.
 *
 * Without rounds a block that runs out keeps running, shown as overrun, and
 * every break is taken by hand. That stays the default, because a reader in
 * the middle of a chapter should not have the clock decide for them.
 *
 * With rounds on, the clock keeps the rhythm instead. A block that reaches its
 * length rolls straight into its break, and every `every`th break is the long
 * one. When a break is up the next block is set out: held at zero, ready, for
 * the reader to start, or running on its own if they asked for that.
 *
 * Everything here is arithmetic on the sitting's own record, so a reload, a
 * tab left in the background or a sitting taken over from another device
 * lands on the same round it would have reached anyway. Each transition is
 * dated to the second it was due, not to whenever a throttled tab next woke.
 *
 * A round is a block that ended into a break: the count is the focus
 * stretches already in the chain. A block ended early by hand still counts,
 * since the break after it is still a break.
 */

import type { SessionSegment } from './data';
import { MAX_BREAK_SECONDS, clampBreakSeconds, clampSessionSeconds } from './session-safety';

export interface TimerCycle {
  /** Blocks in a set: the long break comes after this many. */
  every: number;
  /** The long break, in seconds. */
  longSeconds: number;
  /** The ordinary break, in seconds. */
  shortSeconds: number;
  /** Whether the next block runs on its own once a break is up. */
  autoStart: boolean;
}

/** What Settings offers: blocks to a set, and the long break's length. */
export const ROUND_COUNTS = [2, 3, 4, 5, 6] as const;
export const LONG_BREAK_LENGTHS = [15, 20, 30] as const;
export const DEFAULT_SHORT_SECONDS = 5 * 60;

/**
 * Past this with no sign of anybody, a break that is up does not start the
 * next block on its own even when asked to: it holds it. The same hour an
 * untimed sitting is held after (IDLE_OPEN_MS in lib/timer-idle.ts). Without
 * it a laptop left open on the timer would roll through rounds all night,
 * and since a block never runs into overrun here, the idle rule that would
 * have caught it never trips.
 */
export const AUTO_START_QUIET_MS = 60 * 60 * 1000;

/** Never more transitions than this in one catch-up, whatever the data says. */
const MAX_STEPS = 64;

export function sanitizeCycle(value: unknown): TimerCycle | null {
  if (!value || typeof value !== 'object') return null;
  const c = value as Partial<TimerCycle>;
  const every = Math.round(Number(c.every));
  const longSeconds = Math.round(Number(c.longSeconds));
  const shortSeconds = Math.round(Number(c.shortSeconds));
  if (!Number.isFinite(every) || every < 1 || every > 12) return null;
  if (!Number.isFinite(longSeconds) || longSeconds <= 0) return null;
  if (!Number.isFinite(shortSeconds) || shortSeconds <= 0) return null;
  return {
    every,
    longSeconds: Math.min(MAX_BREAK_SECONDS, longSeconds),
    shortSeconds: Math.min(MAX_BREAK_SECONDS, shortSeconds),
    autoStart: c.autoStart === true,
  };
}

/** How many rounds the chain has finished: its focus stretches. */
export function roundsDone(segments: readonly Pick<SessionSegment, 'kind'>[]): number {
  let n = 0;
  for (const s of segments) if (s.kind === 'focus') n += 1;
  return n;
}

/** Whether the break after the `n`th round is the long one. */
export function isLongAfter(cycle: TimerCycle, n: number): boolean {
  return n > 0 && n % cycle.every === 0;
}

/** How long the break after the `n`th round runs. */
export function breakAfter(cycle: TimerCycle, n: number): number {
  return isLongAfter(cycle, n) ? cycle.longSeconds : cycle.shortSeconds;
}

export interface RoundReading {
  /** Which round of the set, from 1. */
  round: number;
  /** Rounds in a set. */
  of: number;
  /** On a break: whether it is the long one. */
  long: boolean;
}

/**
 * Where the sitting stands. In a block, the round being worked; on a break,
 * the round that just ended.
 */
export function readRound(
  cycle: TimerCycle,
  phase: 'focus' | 'break',
  segments: readonly Pick<SessionSegment, 'kind'>[],
): RoundReading {
  const n = roundsDone(segments);
  if (phase === 'break') {
    const last = Math.max(1, n);
    return { round: ((last - 1) % cycle.every) + 1, of: cycle.every, long: isLongAfter(cycle, last) };
  }
  return { round: (n % cycle.every) + 1, of: cycle.every, long: false };
}

/** The timer's fields this reads and writes. Structural, so the timer keeps its own type. */
export interface CyclingState {
  phase: 'focus' | 'break';
  isPaused: boolean;
  pausedAt: number | null;
  startedAt: number;
  stretchStartedAt: number;
  accumulatedMs: number;
  targetSeconds: number | null;
  breakSeconds: number | null;
  lastInputAt: number;
  segments: SessionSegment[];
  cycle?: TimerCycle | null;
}

export type CycleEvent = 'break' | 'back';

/** When the running stretch is due to end, or null when nothing is due. */
export function stretchEndsAt(state: CyclingState): number | null {
  if (!state.cycle || state.isPaused) return null;
  const length = state.phase === 'focus' ? state.targetSeconds : state.breakSeconds;
  if (length == null || length <= 0) return null;
  return state.startedAt + Math.max(0, length * 1000 - state.accumulatedMs);
}

function close(state: CyclingState, at: number): SessionSegment[] {
  const ms = Math.max(0, state.accumulatedMs) + Math.max(0, at - state.startedAt);
  const seconds = state.phase === 'break' ? clampBreakSeconds(ms / 1000) : clampSessionSeconds(ms / 1000);
  if (seconds <= 0) return state.segments;
  return [
    ...state.segments,
    {
      kind: state.phase,
      ordinal: state.segments.length + 1,
      startedAt: new Date(state.stretchStartedAt).toISOString(),
      seconds,
      targetSeconds: state.phase === 'break' ? state.breakSeconds : state.targetSeconds,
    },
  ];
}

/**
 * Run the rhythm forward to `now`: every block and break whose length came
 * due in the meantime is closed at the second it was due and the next one
 * opened there. Hands back the same object when nothing was due, and the
 * transitions that happened, oldest first, for the chime and the notice.
 *
 * Stops at a held block, since a held clock is waiting on the reader.
 * Nothing here counts as input: `lastInputAt` is left as it was, so the idle
 * rule still sees the reader's last real sign.
 */
export function advanceCycle<T extends CyclingState>(
  state: T,
  now: number,
): { state: T; events: CycleEvent[] } {
  const events: CycleEvent[] = [];
  let s = state;
  for (let i = 0; i < MAX_STEPS; i += 1) {
    const cycle = s.cycle;
    const end = stretchEndsAt(s);
    if (!cycle || end == null || end > now) break;
    const segments = close(s, end);
    if (s.phase === 'focus') {
      s = {
        ...s,
        phase: 'break',
        segments,
        breakSeconds: breakAfter(cycle, roundsDone(segments)),
        startedAt: end,
        stretchStartedAt: end,
        accumulatedMs: 0,
        isPaused: false,
        pausedAt: null,
      };
      events.push('break');
    } else {
      // The next break's length goes back to the short one: a long break
      // just ended, and `breakSeconds` is read by the next manual Break too.
      const run = cycle.autoStart && end - s.lastInputAt < AUTO_START_QUIET_MS;
      s = {
        ...s,
        phase: 'focus',
        segments,
        breakSeconds: cycle.shortSeconds,
        startedAt: end,
        stretchStartedAt: end,
        accumulatedMs: 0,
        isPaused: !run,
        pausedAt: run ? null : end,
      };
      events.push('back');
    }
  }
  return { state: s, events };
}

/**
 * The notes ahead of a running stretch, as the wall-clock moments they are
 * due: the end of this block and the end of the break after it, or the end
 * of this break. Only notes still ahead of `now` are returned.
 */
export function upcomingChimes(state: CyclingState, now: number): { kind: CycleEvent; at: number }[] {
  const cycle = state.cycle;
  const end = stretchEndsAt(state);
  if (!cycle || end == null) return [];
  if (state.phase === 'break') return end > now ? [{ kind: 'back', at: end }] : [];
  const rest = breakAfter(cycle, roundsDone(state.segments) + 1) * 1000;
  return [
    { kind: 'break' as const, at: end },
    { kind: 'back' as const, at: end + rest },
  ].filter((note) => note.at > now);
}
