import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blockEndAt, idleTripped, lengthToLog, quietPoint, type IdleState } from './timer-idle';

const MIN = 60 * 1000;
const T0 = Date.UTC(2026, 8, 20, 18, 0);

function state(patch: Partial<IdleState> = {}): IdleState {
  return {
    phase: 'focus', isPaused: false, targetSeconds: null, lastInputAt: T0, startedAt: T0, accumulatedMs: 0,
    ...patch,
  };
}

test('an open sitting is held after an hour with no input, not before', () => {
  assert.equal(idleTripped(state(), T0 + 59 * MIN), false);
  assert.equal(idleTripped(state(), T0 + 60 * MIN), true);
  assert.equal(idleTripped(state({ lastInputAt: T0 + 30 * MIN }), T0 + 60 * MIN), false);
});

test('a block is held only once past its target and twenty quiet minutes', () => {
  const block = state({ targetSeconds: 45 * 60 });
  assert.equal(blockEndAt(block), T0 + 45 * MIN);
  // Reading a paper book for the whole block with no input is fine.
  assert.equal(idleTripped(block, T0 + 44 * MIN), false);
  assert.equal(idleTripped(block, T0 + 46 * MIN), true);
  assert.equal(idleTripped({ ...block, lastInputAt: T0 + 40 * MIN }, T0 + 59 * MIN), false);
  assert.equal(idleTripped({ ...block, lastInputAt: T0 + 40 * MIN }, T0 + 60 * MIN), true);
});

test('a pause or a break never trips the idle rule', () => {
  assert.equal(idleTripped(state({ isPaused: true }), T0 + 300 * MIN), false);
  assert.equal(idleTripped(state({ phase: 'break' }), T0 + 300 * MIN), false);
});

test('the quiet point is the last input, or the block end when that came later', () => {
  assert.equal(quietPoint(state({ lastInputAt: T0 + 20 * MIN }), T0 + 90 * MIN), T0 + 20 * MIN);
  const block = state({ targetSeconds: 45 * 60, lastInputAt: T0 + 2 * MIN });
  assert.equal(quietPoint(block, T0 + 70 * MIN), T0 + 45 * MIN);
  // Nothing worth trimming inside five minutes.
  assert.equal(quietPoint(state({ lastInputAt: T0 + 87 * MIN }), T0 + 90 * MIN), null);
});

test('an untimed sitting nobody touched is not given a length until the reader picks one', () => {
  const open = { quiet: {}, segments: [{ targetSeconds: null }] };
  for (const recoveryReason of ['idle', 'away', 'max']) {
    assert.equal(lengthToLog({ ...open, recoveryReason }), null, recoveryReason);
  }
  assert.equal(lengthToLog({ ...open, recoveryReason: 'idle', length: 'full' }), 'full');
  assert.equal(lengthToLog({ ...open, recoveryReason: 'idle', length: 'quiet' }), 'quiet');
});

test('a block opens where it always did, and a choice made on it holds', () => {
  const block = { quiet: {}, segments: [{ targetSeconds: null }, { targetSeconds: 1500 }] };
  assert.equal(lengthToLog({ ...block, recoveryReason: 'idle' }), 'quiet');
  assert.equal(lengthToLog({ ...block, recoveryReason: 'away' }), 'full');
  assert.equal(lengthToLog({ ...block, recoveryReason: 'idle', length: 'full' }), 'full');
});

test('with nothing to cut, or ended by the reader, it is the full length', () => {
  const segments = [{ targetSeconds: null }];
  assert.equal(lengthToLog({ recoveryReason: 'idle', segments }), 'full');
  assert.equal(lengthToLog({ quiet: {}, segments }), 'full');
});
