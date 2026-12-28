import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Course, Session } from './data';
import { goalLine } from './goal-line';

const TODAY = '2026-12-23';
const sat = (id: string, date: string, hours: number) =>
  ({ id, courseId: 'a', date, durationSeconds: hours * 3600 }) as Session;
const courses = [{ id: 'a', weeklyGoalHours: 6 }, { id: 'b', weeklyGoalHours: 4 }] as Course[];
const line = (sessions: Session[], added: Session, dailyGoalHours = 4) =>
  goalLine({ sessions, added, courses, dailyGoalHours, today: TODAY });

test('the session that meets the day says so, once', () => {
  const morning = sat('1', TODAY, 2);
  assert.equal(line([], morning), null);
  assert.equal(line([morning], sat('2', TODAY, 2)), 'That meets today’s goal of 4h.');
  assert.equal(line([morning, sat('2', TODAY, 2)], sat('3', TODAY, 1)), null);
});

test('the week leads when one session meets both, and yesterday’s time never meets today', () => {
  const monday = sat('1', '2026-12-21', 6);
  assert.equal(line([monday], sat('2', TODAY, 4)), 'That meets this week’s goal of 10h.');
  assert.equal(line([], sat('2', '2026-12-22', 5)), null);
  // Last week's time counts toward neither.
  assert.equal(line([monday], sat('2', '2026-12-20', 9)), null);
});

test('a row already on the record and a term that is not on say nothing', () => {
  const row = sat('1', TODAY, 5);
  assert.equal(line([row], row), null);
  assert.equal(line([], row, 0), null);
});
