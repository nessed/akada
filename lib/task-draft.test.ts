import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { clearTaskDraft, loadTaskDraft, saveTaskDraft } from './task-draft';

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  (globalThis as { window?: unknown }).window = {
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  };
});

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
});

const draft = { title: 'Lab report', due: '2027-02-01', kind: 'task' as const, pages: '', weight: '10' };

test('a task half typed comes back, until it is added or cancelled', () => {
  saveTaskDraft(draft);
  assert.deepEqual(loadTaskDraft(), draft);
  clearTaskDraft();
  assert.equal(loadTaskDraft(), null);
});

test('a draft with no title is nothing to bring back', () => {
  saveTaskDraft(draft);
  saveTaskDraft({ ...draft, title: '  ' });
  assert.equal(loadTaskDraft(), null);
  assert.equal(store.size, 0);
});

test('whatever is stored, only a real draft comes out', () => {
  for (const bad of ['{', 'null', '[]', '{"title":4}']) {
    store.set('akada.task.draft.v1', bad);
    assert.equal(loadTaskDraft(), null, bad);
  }
  store.set('akada.task.draft.v1', '{"title":"x","due":"soon","kind":"party"}');
  assert.deepEqual(loadTaskDraft(), { title: 'x', due: '', kind: null, pages: '', weight: '' });
});
