import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isOverdue, isPastExam } from './derive';

const today = '2026-10-20';
const row = (kind: 'task' | 'reading' | 'exam', dueDate: string | null, completed = false) => ({ kind, dueDate, completed });

test('an exam whose day has gone is past, never overdue', () => {
  const sat = row('exam', '2026-10-14');
  assert.equal(isPastExam(sat, today), true);
  assert.equal(isOverdue(sat, today), false);
});

test('work past its date is overdue, and today is not past', () => {
  assert.equal(isOverdue(row('task', '2026-10-19'), today), true);
  assert.equal(isOverdue(row('reading', '2026-10-19'), today), true);
  assert.equal(isOverdue(row('task', today), today), false);
  assert.equal(isPastExam(row('exam', today), today), false);
});

test('finished or undated is neither', () => {
  for (const t of [row('exam', '2026-10-14', true), row('task', null), row('exam', null)]) {
    assert.equal(isPastExam(t, today) || isOverdue(t, today), false);
  }
});
