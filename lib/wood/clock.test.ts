import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BREAK_PACE, sceneAtFocus } from './clock';

test('the scene clock at a focus second counts the breaks before it, slowed', () => {
  const segments = [
    { kind: 'focus' as const, startedAt: '2026-09-21T15:00:00.000Z', seconds: 1500, targetSeconds: 1500 },
    { kind: 'break' as const, startedAt: '2026-09-21T15:25:00.000Z', seconds: 300, targetSeconds: 300 },
  ];
  assert.equal(sceneAtFocus(segments, 1000), 1000);
  assert.equal(sceneAtFocus(segments, 1550), 1550 + 300 * BREAK_PACE);
});
