import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATALOG_TERM, atRest, nextTerm, termLabelOf, termPhase, termProgress, termStanding, upcomingTerms, termDatesProblem } from './terms';

const FALL = { startDate: '2026-08-31', endDate: '2026-12-18' };
const labels = (today: string) => upcomingTerms(today).map((t) => t.label);

test('the terms on offer are never ones already over, across the new year', () => {
  assert.deepEqual(labels('2026-12-18'), ['Fall 2026', 'Spring 2027', 'Summer 2027']);
  assert.deepEqual(labels('2026-12-19'), ['Spring 2027', 'Summer 2027', 'Fall 2027']);
  assert.deepEqual(labels('2027-01-02'), ['Spring 2027', 'Summer 2027', 'Fall 2027']);
});

test('published dates beat the usual shape', () => {
  const spring = upcomingTerms('2026-12-28')[0];
  assert.deepEqual(spring, { label: 'Spring 2027', start: '2027-01-11', end: '2027-05-14' });
});

test('the term offered next is never the one the reader is in', () => {
  assert.equal(nextTerm('2026-12-28', 'Fall 2026').label, 'Spring 2027');
  assert.equal(nextTerm('2026-12-10', 'Fall 2026').label, 'Spring 2027');
  assert.equal(nextTerm('2026-12-28', 'spring semester 2027').label, 'Summer 2027');
  assert.equal(nextTerm('2026-10-01', null).label, 'Fall 2026');
});

test('a term’s last day is still the term', () => {
  assert.equal(termPhase(FALL, '2026-08-30'), 'before');
  assert.equal(termPhase(FALL, '2026-08-31'), 'during');
  assert.equal(termPhase(FALL, '2026-12-18'), 'during');
  assert.equal(termPhase(FALL, '2026-12-19'), 'after');
  assert.equal(termPhase({ startDate: null, endDate: null }, '2030-01-01'), 'undated');
  assert.equal(termPhase(null, '2026-12-19'), 'undated');
});

test('progress counts both ends and says nothing off the term', () => {
  assert.deepEqual(termProgress(FALL, '2026-08-31'), { week: 1, weeks: 16, day: 1, days: 110, daysLeft: 109 });
  assert.equal(termProgress(FALL, '2026-09-07')?.week, 2);
  assert.deepEqual(termProgress(FALL, '2026-12-18'), { week: 16, weeks: 16, day: 110, days: 110, daysLeft: 0 });
  assert.equal(termProgress(FALL, '2026-12-28'), null);
  assert.equal(termProgress(FALL, '2026-08-01'), null);
});

test('dated work ahead keeps a finished term on', () => {
  const late = { completed: false, dueDate: '2026-12-22' };
  assert.equal(termStanding(FALL, [], '2026-12-19'), 'between');
  assert.equal(termStanding(FALL, [late], '2026-12-19'), 'on');
  assert.equal(termStanding(FALL, [late], '2026-12-22'), 'on');
  assert.equal(termStanding(FALL, [late], '2026-12-23'), 'between');
  assert.equal(termStanding(FALL, [{ ...late, completed: true }], '2026-12-19'), 'between');
  assert.equal(termStanding(FALL, [{ completed: false, dueDate: null }], '2026-12-19'), 'between');
  assert.equal(termStanding({ startDate: null, endDate: null }, [], '2030-01-01'), 'on');
});

test('goals rest only when the term is not on', () => {
  const courses = [{ weeklyGoalHours: 6 }];
  assert.equal(atRest(courses, 'on'), courses);
  assert.equal(atRest(courses, 'between')[0].weeklyGoalHours, 0);
  assert.equal(courses[0].weeklyGoalHours, 6);
});

test('a semester’s name gives up its term however it is written', () => {
  assert.equal(termLabelOf('Spring Semester 2027'), 'Spring 2027');
  assert.equal(termLabelOf('FALL 2026'), 'Fall 2026');
  assert.equal(termLabelOf('Third year'), null);
  assert.equal(termLabelOf(CATALOG_TERM), CATALOG_TERM);
});

test('semester dates need both ends, in order, within a year', () => {
  assert.ok(termDatesProblem('', '2027-05-14'));
  assert.ok(termDatesProblem('2027-01-11', ''));
  assert.ok(termDatesProblem('2027-05-14', '2027-01-11'));
  assert.ok(termDatesProblem('2027-01-11', '2027-01-11'));
  assert.ok(termDatesProblem('2027-01-11', '2028-05-14'));
  assert.equal(termDatesProblem('2027-01-11', '2027-05-14'), null);
});
