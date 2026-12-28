import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  advanceRun,
  cleanReads,
  finishRun,
  passedThrough,
  startRun,
} from './reads';
import { wordCount } from './store';

const at = (d: number) => new Date(Date.UTC(2026, 8, d)).toISOString();

test('cleanReads drops skims, scrolls and junk, and keeps them in date order', () => {
  const reads = cleanReads([
    { seconds: 600, words: 2000, at: at(3) },
    { seconds: 30, words: 100, at: at(1) }, // under a minute
    { seconds: 60, words: 5000, at: at(2) }, // 5000 wpm, a jump to the end
    { seconds: 'x', words: 10, at: at(2) },
    null,
    { seconds: 300, words: 900, at: at(1) },
  ]);
  assert.deepEqual(reads.map((r) => r.at), [at(1), at(3)]);
  assert.deepEqual(cleanReads('nope'), []);
});

test('a read slower than 40 words a minute is the clock left running', () => {
  assert.deepEqual(cleanReads([{ seconds: 3600, words: 1000, at: at(1) }]), []);
  assert.equal(cleanReads([{ seconds: 600, words: 1000, at: at(1) }]).length, 1);
});

test('a run has to pass each quarter of the note, with time between, to be kept', () => {
  let run = startRun('s1');
  // Read steadily: 30s to each checkpoint, 30s to the end.
  for (const [p, s] of [[0.1, 30], [0.3, 30], [0.55, 30], [0.8, 30], [0.99, 30]] as const) run = advanceRun(run, p, s);
  assert.equal(passedThrough(run), true);
  assert.deepEqual(finishRun({ ...run, seenSeconds: 150 }, 500, at(5)), { seconds: 150, words: 500, at: at(5) });

  // A jump from the top to the end after a minute passes every mark at once.
  let jump = advanceRun(startRun('s1'), 0.1, 60);
  jump = advanceRun(jump, 0.99, 1);
  assert.equal(passedThrough(jump), false);
  assert.equal(finishRun(jump, 200, at(5)), null);
});

test('fenced code and table rules are not words', () => {
  assert.equal(wordCount('one two\n\n```js\nconst a = 1;\n```\n\n| a | b |\n|---|---|\n| c | d |'), 6);
});
