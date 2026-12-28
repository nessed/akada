import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isElsewhere, planTerm, sameTerm, type StoredTerm } from './term-plan';

const TODAY = '2026-12-28';
const stored = (over: Partial<StoredTerm> = {}): StoredTerm => ({
  id: 't1', label: 'Fall 2026', startDate: '2026-08-31', endDate: '2026-12-18', createdAt: '2026-08-20T00:00:00Z', ...over,
});
const plan = (active: StoredTerm | null, activeHasCourses: boolean, named?: { label: string; start?: string; end?: string }, others: StoredTerm[] = []) =>
  planTerm({ today: TODAY, active, activeHasCourses, terms: active ? [active, ...others] : others, named });

test('nothing in Akada: the term running or coming next, or the one named', () => {
  assert.deepEqual(plan(null, false), { kind: 'create', label: 'Spring 2027', start: '2027-01-11', end: '2027-05-14' });
  assert.deepEqual(plan(null, false, { label: 'Summer 2027' }), { kind: 'create', label: 'Summer 2027', start: '2027-06-01', end: '2027-08-13' });
  assert.deepEqual(plan(null, false, { label: 'Spring 2027', start: '2027-01-18', end: '2027-05-22' }), {
    kind: 'create', label: 'Spring 2027', start: '2027-01-18', end: '2027-05-22',
  });
});

test('a term with courses stays, over or not', () => {
  const fall = plan(stored(), true);
  assert.ok(fall.kind === 'use' && !fall.patch && !fall.activate);
  const spring = plan(stored(), true, { label: 'Spring 2027' });
  assert.ok(spring.kind === 'refuse');
  assert.match(spring.message, /still in Fall 2026, which ended on 2026-12-18, with courses in it\. Nothing was added\./);
});

test('an empty term that ended, or that nobody chose, becomes the current one', () => {
  for (const term of [stored(), stored({ startDate: null, endDate: null, createdAt: '2026-12-20T09:00:00Z' })]) {
    const next = plan(term, false);
    assert.ok(next.kind === 'use');
    assert.deepEqual(next.patch, { label: 'Spring 2027', start_date: '2027-01-11', end_date: '2027-05-14' });
  }
  // Unless that would leave two terms by one name.
  const two = plan(stored(), false, undefined, [stored({ id: 't2', label: 'Spring 2027' })]);
  assert.ok(two.kind === 'use' && two.term.id === 't1' && !two.patch);
});

test('naming another term they already have never opens it over the one they are on', () => {
  const other = plan(stored({ label: 'Spring 2027', endDate: '2027-05-14' }), false, { label: 'Fall 2026' }, [stored({ id: 't0' })]);
  assert.ok(other.kind === 'refuse');
  assert.match(other.message, /Fall 2026 is one of the student’s terms, but Akada is on Spring 2027/);
});

test('terms match by season and year, and other dates mean another university', () => {
  assert.ok(sameTerm('Spring 2027', 'spring semester 2027'));
  assert.ok(sameTerm(' Semester  1', 'semester 1'));
  assert.ok(!sameTerm('Semester 1', 'Semester 2'));
  assert.ok(isElsewhere({ label: 'Spring 2027', start: '2027-01-18', end: '2027-05-22' }, TODAY));
  assert.ok(!isElsewhere({ label: 'Spring 2027', start: '2027-01-11', end: '2027-05-14' }, TODAY));
  assert.ok(!isElsewhere({ label: 'Spring 2027' }, TODAY));
});
