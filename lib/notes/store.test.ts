import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import type { StudyNote } from '../data';
import { dropDraft, keepDraft, noteToPutBack, readDraft, relativeLabel } from './store';

const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
});
beforeEach(() => store.clear());

test("one note's unsaved text is still there after another note's editor was opened", () => {
  keepDraft('a', 'typed into A');
  // Opening B and typing nothing clears B's draft, and used to clear A's.
  assert.equal(readDraft('b'), null);
  dropDraft('b');
  keepDraft('new', 'a new one');
  assert.equal(readDraft('a'), 'typed into A');
  assert.equal(readDraft('new'), 'a new one');
  assert.ok([...store.keys()].every((k) => k.startsWith('akada.')));
});

test('a draft left in the old single slot is not lost', () => {
  store.set('akada.notes.draft.v1', JSON.stringify({ target: 'a', text: 'from before' }));
  assert.equal(readDraft('b'), null);
  assert.equal(readDraft('a'), 'from before');
  dropDraft('a');
  assert.equal(readDraft('a'), null);
});

test('undoing a delete puts back the task link and the timed reads', () => {
  const reads = [{ at: '2026-10-01T10:00:00.000Z', seconds: 300, words: 900 }] as unknown as StudyNote['reads'];
  const gone: StudyNote = {
    id: 'n1', courseId: 'c1', title: 'Limits', markdown: '# Limits', checks: { q1: 'got' }, source: 'app',
    taskId: 't1', reads, createdAt: '2026-10-01T09:00:00.000Z', updatedAt: '2026-10-01T09:00:00.000Z',
  };
  const { updatedAt, ...rest } = gone;
  assert.ok(updatedAt);
  assert.deepEqual(noteToPutBack(gone), rest);
});

test('a note from 11pm last night is from yesterday', () => {
  const at = (day: number, hour: number) => new Date(2026, 9, day, hour).getTime();
  mock.timers.enable({ apis: ['Date'], now: at(6, 9) });
  try {
    assert.equal(relativeLabel(at(6, 8)), 'Today');
    assert.equal(relativeLabel(at(5, 23)), 'Yesterday');
    assert.equal(relativeLabel(at(4, 10)), '2d ago');
  } finally {
    mock.timers.reset();
  }
});
