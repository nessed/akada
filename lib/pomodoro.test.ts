import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  AUTO_START_QUIET_MS,
  advanceCycle,
  breakAfter,
  readRound,
  roundsDone,
  sanitizeCycle,
  upcomingChimes,
  type CyclingState,
  type TimerCycle,
} from './pomodoro';

const MIN = 60 * 1000;
const T0 = Date.UTC(2026, 11, 11, 9, 0);

const CYCLE: TimerCycle = { every: 4, longSeconds: 15 * 60, shortSeconds: 5 * 60, autoStart: false };

function sitting(patch: Partial<CyclingState> = {}): CyclingState {
  return {
    phase: 'focus',
    isPaused: false,
    pausedAt: null,
    startedAt: T0,
    stretchStartedAt: T0,
    accumulatedMs: 0,
    targetSeconds: 25 * 60,
    breakSeconds: 5 * 60,
    lastInputAt: T0,
    segments: [],
    cycle: CYCLE,
    ...patch,
  };
}

test('nothing moves before the block is up, and the same object comes back', () => {
  const s = sitting();
  const out = advanceCycle(s, T0 + 24 * MIN);
  assert.equal(out.state, s);
  assert.deepEqual(out.events, []);
});

test('a block that reaches its length rolls into its break at the second it was due', () => {
  const out = advanceCycle(sitting(), T0 + 26 * MIN);
  assert.deepEqual(out.events, ['break']);
  assert.equal(out.state.phase, 'break');
  assert.equal(out.state.startedAt, T0 + 25 * MIN);
  assert.equal(out.state.breakSeconds, 5 * 60);
  assert.equal(out.state.segments.length, 1);
  assert.equal(out.state.segments[0].seconds, 25 * 60);
  assert.equal(out.state.segments[0].targetSeconds, 25 * 60);
  // A transition is not the reader doing anything.
  assert.equal(out.state.lastInputAt, T0);
});

test('a break that is up sets out the next block held at zero', () => {
  const out = advanceCycle(sitting(), T0 + 40 * MIN);
  assert.deepEqual(out.events, ['break', 'back']);
  assert.equal(out.state.phase, 'focus');
  assert.equal(out.state.isPaused, true);
  assert.equal(out.state.pausedAt, T0 + 30 * MIN);
  assert.equal(out.state.accumulatedMs, 0);
  assert.equal(out.state.segments.length, 2);
  assert.equal(out.state.segments[1].kind, 'break');
  assert.equal(out.state.segments[1].seconds, 5 * 60);
  // Held, so nothing further happens however long it sits.
  assert.equal(advanceCycle(out.state, T0 + 400 * MIN).state, out.state);
});

test('the fourth break is the long one, and the next after it is short again', () => {
  const auto = { ...CYCLE, autoStart: true };
  // Keep the reader present so the blocks start on their own.
  let s = sitting({ cycle: auto });
  const breaks: number[] = [];
  let t = T0;
  for (let round = 1; round <= 5; round += 1) {
    t += 25 * MIN;
    s = { ...s, lastInputAt: t - MIN };
    s = advanceCycle(s, t).state;
    assert.equal(s.phase, 'break');
    breaks.push(s.breakSeconds ?? 0);
    t += (s.breakSeconds ?? 0) * 1000;
    s = advanceCycle(s, t).state;
    assert.equal(s.phase, 'focus');
    assert.equal(s.isPaused, false);
  }
  assert.deepEqual(breaks, [300, 300, 300, 900, 300]);
  assert.equal(roundsDone(s.segments), 5);
});

test('starting on its own needs a sign of the reader within the hour', () => {
  const auto = sitting({ cycle: { ...CYCLE, autoStart: true } });
  const out = advanceCycle(auto, T0 + 10 * 60 * MIN);
  // Last input at T0. The first break ends at 0:30, under the hour, so the
  // second block runs; the second break ends at 1:00, so the third is held.
  assert.equal(AUTO_START_QUIET_MS, 60 * MIN);
  assert.deepEqual(out.events, ['break', 'back', 'break', 'back']);
  assert.equal(out.state.isPaused, true);
  assert.equal(roundsDone(out.state.segments), 2);
});

test('a paused block and an open block never move', () => {
  const held = sitting({ isPaused: true, pausedAt: T0 + 5 * MIN, accumulatedMs: 5 * MIN });
  assert.equal(advanceCycle(held, T0 + 90 * MIN).state, held);
  const open = sitting({ targetSeconds: null });
  assert.equal(advanceCycle(open, T0 + 90 * MIN).state, open);
  const off = sitting({ cycle: null });
  assert.equal(advanceCycle(off, T0 + 90 * MIN).state, off);
});

test('a resumed block counts what it banked before the pause', () => {
  const resumed = sitting({ startedAt: T0 + 20 * MIN, accumulatedMs: 10 * MIN });
  const out = advanceCycle(resumed, T0 + 36 * MIN);
  assert.equal(out.state.phase, 'break');
  assert.equal(out.state.startedAt, T0 + 35 * MIN);
  assert.equal(out.state.segments[0].seconds, 25 * 60);
});

test('rounds read from the chain', () => {
  const focus = { kind: 'focus' as const };
  const rest = { kind: 'break' as const };
  assert.deepEqual(readRound(CYCLE, 'focus', []), { round: 1, of: 4, long: false });
  assert.deepEqual(readRound(CYCLE, 'break', [focus]), { round: 1, of: 4, long: false });
  assert.deepEqual(readRound(CYCLE, 'focus', [focus, rest, focus, rest, focus, rest]), { round: 4, of: 4, long: false });
  assert.deepEqual(
    readRound(CYCLE, 'break', [focus, rest, focus, rest, focus, rest, focus]),
    { round: 4, of: 4, long: true },
  );
  assert.deepEqual(
    readRound(CYCLE, 'focus', [focus, rest, focus, rest, focus, rest, focus, rest]),
    { round: 1, of: 4, long: false },
  );
  assert.equal(breakAfter(CYCLE, 8), 900);
  assert.equal(breakAfter(CYCLE, 0), 300);
});

test('the chimes ahead are the block end and the break after it', () => {
  const notes = upcomingChimes(sitting(), T0 + 5 * MIN);
  assert.deepEqual(notes, [
    { kind: 'break', at: T0 + 25 * MIN },
    { kind: 'back', at: T0 + 30 * MIN },
  ]);
  const fourth = sitting({
    segments: [1, 2, 3, 4, 5, 6].map((i) => ({
      kind: i % 2 ? ('focus' as const) : ('break' as const),
      ordinal: i,
      startedAt: new Date(T0).toISOString(),
      seconds: 60,
      targetSeconds: null,
    })),
  });
  assert.equal(upcomingChimes(fourth, T0)[1].at, T0 + 40 * MIN);
  assert.deepEqual(upcomingChimes(sitting({ isPaused: true, pausedAt: T0 }), T0), []);
});

test('a stored cycle is read back only when it makes sense', () => {
  assert.equal(sanitizeCycle(null), null);
  assert.equal(sanitizeCycle({ every: 0, longSeconds: 900, shortSeconds: 300 }), null);
  assert.deepEqual(sanitizeCycle({ every: 4, longSeconds: 99999, shortSeconds: 300, autoStart: 'yes' }), {
    every: 4,
    longSeconds: 45 * 60,
    shortSeconds: 300,
    autoStart: false,
  });
});
