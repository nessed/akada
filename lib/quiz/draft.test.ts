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

const paper = (patch: Partial<QuizDraft>): QuizDraft => ({ picks: [-1, -1], written: {}, unclear: [], ...patch });
const back = (patch: Partial<QuizDraft>) => {
  saveQuizDraft('q', paper(patch));
  return loadQuizDraft('q', 2);
};

test('answers come back as they were, and a paper with none is not kept', () => {
  assert.equal(back({}), null);
  assert.deepEqual(back({ picks: [1, -1] })?.picks, [1, -1]);
  assert.deepEqual(back({ written: { 1: 'because' } })?.written, { 1: 'because' });
});

test('a paper kept while quizzes had a timer still opens with its answers', () => {
  const old = { ...paper({ picks: [1, -1] }), timerEndsAt: '2026-09-01T10:00:00.000Z', timerPausedRemaining: 90 };
  store.set('akada.quiz.draft.v1.q', JSON.stringify(old));
  assert.deepEqual(loadQuizDraft('q', 2), paper({ picks: [1, -1] }));
  store.set('akada.quiz.draft.v1.q', JSON.stringify({ ...old, picks: [-1, -1] }));
  assert.equal(loadQuizDraft('q', 2), null);
});
