import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { loadQuizDraft, saveQuizDraft, type QuizDraft } from './draft';

const store = new Map<string, string>();
Object.assign(globalThis, {
  window: {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  },
});
beforeEach(() => store.clear());

const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const paper = (patch: Partial<QuizDraft>): QuizDraft => ({ picks: [-1, -1], written: {}, unclear: [], ...patch });
const back = (patch: Partial<QuizDraft>) => {
  saveQuizDraft('q', paper(patch));
  return loadQuizDraft('q', 2);
};

test('a timed quiz opened and left opens fresh after its time, not as a blank paper to hand in', () => {
  assert.equal(back({ timerEndsAt: at(-5) }), null);
});

test('one with an answer in it, or with time left, comes back as it was', () => {
  assert.deepEqual(back({ timerEndsAt: at(-5), picks: [1, -1] })?.picks, [1, -1]);
  assert.deepEqual(back({ timerEndsAt: at(-5), written: { 1: 'because' } })?.written, { 1: 'because' });
  assert.ok(back({ timerEndsAt: at(5) }));
});
