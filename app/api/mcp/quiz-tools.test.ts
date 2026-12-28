import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gradeQuizTool, settledWeakPoints } from './quiz-tools';

type Row = Record<string, unknown>;
type Reply = { isError?: boolean; content: { text: string }[] };

const QUIZ = '22222222-2222-4222-8222-222222222222';
const token = { userId: 'user-1', supabaseAccessToken: 'x' } as never;

/** One quiz row. `meanwhile` runs between a read of it and the write after. */
function fakeSupabase(quiz: Row, meanwhile: () => void = () => {}) {
  return {
    from() {
      let patch: Row | null = null;
      const equals: [string, unknown][] = [];
      const run = () => {
        const hit = equals.every(([col, value]) => quiz[col] === value);
        if (hit && patch) Object.assign(quiz, patch);
        return hit ? [{ ...quiz }] : [];
      };
      const builder = {
        select() { return builder; },
        update(row: Row) { patch = row; return builder; },
        eq(col: string, value: unknown) { equals.push([col, value]); return builder; },
        maybeSingle() {
          const data = run()[0] ?? null;
          meanwhile();
          return Promise.resolve({ data, error: null });
        },
        then(resolve: (v: unknown) => unknown) { return Promise.resolve({ data: run(), error: null }).then(resolve); },
      };
      return builder;
    },
  } as never;
}

const attempt = (at: string) => ({ at, picks: [-1, -1], score: 0, total: 0, written: { 0: 'close', 1: 'steep' } });
const quizRow = (): Row => ({
  id: QUIZ, user_id: 'user-1', title: 'Limits check', updated_at: 'first',
  questions: [
    { kind: 'open', prompt: 'Define a limit.', modelAnswer: 'epsilon-delta', marks: 2 },
    { kind: 'open', prompt: 'Define a slope.', modelAnswer: 'rise over run', marks: 2 },
  ],
  attempts: [attempt('2026-09-21T00:00:00Z')],
});
type Sitting = { at: string; marks?: Record<string, { score: number }> };

test('grade_quiz keeps a sitting handed in while it was marking, and marks the one it read', async () => {
  const quiz = quizRow();
  let handedIn = false;
  const db = fakeSupabase(quiz, () => {
    if (handedIn) return;
    handedIn = true;
    quiz.attempts = [...(quiz.attempts as Row[]), attempt('2026-09-22T00:00:00Z')];
    quiz.updated_at = 'second';
  });
  const reply = (await gradeQuizTool(token, { quiz_id: QUIZ, grades: [{ number: 1, score: 2, feedback: 'Yes.' }] }, db)) as Reply;
  assert.equal(reply.isError, undefined, reply.content[0].text);
  const [marked, fresh] = quiz.attempts as Sitting[];
  assert.equal(marked.marks?.['0'].score, 2);
  assert.equal(fresh.at, '2026-09-22T00:00:00Z');
  assert.equal(fresh.marks, undefined);
});

test('grade_quiz keeps both when two answers are marked at the same moment', async () => {
  const quiz = quizRow();
  await Promise.all([1, 2].map((number) => gradeQuizTool(token, { quiz_id: QUIZ, grades: [{ number, score: number, feedback: '' }] }, fakeSupabase(quiz))));
  const [marked] = quiz.attempts as Sitting[];
  assert.deepEqual([marked.marks?.['0']?.score, marked.marks?.['1']?.score], [1, 2]);
});

test('a weak point is settled by full marks just given, on every question tied to it', () => {
  const [A, B] = ['weak-a', 'weak-b'];
  const written = (weakPointId?: string) => ({ kind: 'open' as const, prompt: 'Q', options: [], answer: -1, marks: 2, weakPointId });
  const choice = (weakPointId: string) => ({ prompt: 'Q', options: ['x', 'y'], answer: 1, weakPointId });
  const settled = (questions: unknown[], picks: number[], marks: Record<string, number>, just: number[], unclear?: number[]) =>
    settledWeakPoints(
      questions as never,
      { at: 'x', picks, score: 0, total: 0, unclear, marks: Object.fromEntries(Object.entries(marks).map(([i, score]) => [i, { score, outOf: 2, feedback: '' }])) },
      new Set(just),
    );
  assert.deepEqual(settled([written(A), written(B), written()], [-1, -1, -1], { 0: 2, 1: 1.5, 2: 2 }, [0, 1, 2]), [A]);
  // Two questions on one point: both have to be right, and marked.
  assert.deepEqual(settled([written(A), written(A)], [-1, -1], { 0: 2 }, [0]), []);
  assert.deepEqual(settled([written(A), choice(A)], [-1, 0], { 0: 2 }, [0]), []);
  assert.deepEqual(settled([written(A), choice(A)], [-1, 1], { 0: 2 }, [0]), [A]);
  // Flagged unclear says nothing; settled by an earlier marking is not news.
  assert.deepEqual(settled([written(A), choice(A)], [-1, 0], { 0: 2 }, [0], [1]), [A]);
  assert.deepEqual(settled([written(A), written()], [-1, -1], { 0: 2, 1: 2 }, [1]), []);
});
