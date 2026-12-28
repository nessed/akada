import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { clearSetupDraft, readSetupDraft, saveSetupDraft, type DraftCourse } from './setup-draft';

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

const econ: DraftCourse = {
  code: 'ECON 100', name: 'Principles of Economics', credits: 4, section: 'S1', instructor: null,
  meetingTime: null, color: '#abc', tint: '#def', weeklyGoalHours: 8,
};

test('a list of courses comes back after a refresh', () => {
  saveSetupDraft({ courses: [econ], start: '2027-01-11', end: '2027-05-14' });
  assert.deepEqual(readSetupDraft(), { courses: [econ], start: '2027-01-11', end: '2027-05-14' });
  clearSetupDraft();
  assert.equal(readSetupDraft(), null);
});

test('the draft sits under the prefix sign-out clears', () => {
  saveSetupDraft({ courses: [econ], start: '', end: '' });
  assert.ok([...store.keys()].every((key) => key.startsWith('akada.')));
});

test('anything that is not a draft reads as none, and a broken course is dropped', () => {
  store.set('akada.setup.v1', 'not json');
  assert.equal(readSetupDraft(), null);
  store.set('akada.setup.v1', JSON.stringify({ courses: [econ, { code: 'CS 200' }, null] }));
  assert.deepEqual(readSetupDraft()?.courses, [econ]);
});
