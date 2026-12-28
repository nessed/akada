import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Course, Session, Task } from './data';
import {
  daysIn,
  readPace,
  readRhythm,
  readSpan,
  readStandings,
  readTermWeeks,
  termWindow,
  weekWindows,
} from './stats-lens';
import { addDays } from './utils';

// A Wednesday.
const TODAY = '2026-09-23';

function sat(id: string, date: string, minutes: number, patch: Partial<Session> = {}): Session {
  return {
    id, courseId: 'math', taskId: null, date, durationSeconds: minutes * 60, note: '',
    createdAt: `${date}T12:00:00.000Z`, ...patch,
  };
}

function course(id: string, goal: number): Course {
  return { id, code: id.toUpperCase(), name: id, color: '#A8B89B', weeklyGoalHours: goal, createdAt: '2026-08-01T00:00:00.000Z' };
}

function task(id: string, patch: Partial<Task> = {}): Task {
  return {
    id, courseId: 'math', title: id, dueDate: null, priority: 'normal', completed: false,
    completedAt: null, createdAt: `${TODAY}T09:00:00.000Z`, ...patch,
  };
}

test('a week is set beside last week by the same day, not the whole of it', () => {
  const w = weekWindows(TODAY);
  assert.deepEqual(w.now, { from: '2026-09-21', to: TODAY });
  assert.deepEqual(w.before, { from: '2026-09-14', to: '2026-09-16' });
});

test('the semester runs from its first day, and not before it has begun', () => {
  assert.deepEqual(termWindow('2026-09-01', TODAY), { from: '2026-09-01', to: TODAY });
  assert.equal(daysIn(termWindow('2026-10-01', TODAY)), 1);
});

test('the two weeks are running totals, Monday first', () => {
  const pace = readPace(
    [sat('a', '2026-09-14', 60), sat('b', '2026-09-20', 30), sat('c', '2026-09-21', 20), sat('d', TODAY, 40), sat('old', '2026-09-07', 600)],
    TODAY,
  );
  assert.equal(pace.todayIndex, 2);
  assert.deepEqual(pace.lastWeek.map((s) => s / 60), [60, 60, 60, 60, 60, 60, 90]);
  assert.deepEqual(pace.thisWeek.slice(0, 3).map((s) => s / 60), [20, 20, 60]);
});

test('a span counts days, sessions and tasks finished, and a skipped task is not finished', () => {
  const figures = readSpan(
    [
      sat('a', '2026-09-21', 30),
      sat('b', '2026-09-21', 60),
      sat('c', '2026-09-22', 90),
      sat('old', '2026-09-10', 45),
    ],
    [
      task('t1', { completed: true, completedAt: `${TODAY}T10:00:00.000Z` }),
      task('t2', { completed: true, completedAt: `${TODAY}T10:00:00.000Z`, completedVia: 'skip' }),
      task('t3'),
    ],
    { from: '2026-09-21', to: TODAY },
  );
  assert.deepEqual(figures, { days: 2, sittings: 3, tasksDone: 1 });
});

test('the weeks start at the first one with a session and end at this one', () => {
  const weeks = readTermWeeks(
    [sat('a', '2026-09-09', 60), sat('b', TODAY, 30), sat('c', TODAY, 30, { courseId: 'econ' })],
    [task('t', { completed: true, completedAt: `${TODAY}T10:00:00.000Z` })],
    '2026-09-01', '2026-12-15', TODAY,
  );
  assert.deepEqual(weeks.map((w) => [w.start, w.n, w.seconds / 60]), [['2026-09-07', 2, 60], ['2026-09-14', 3, 0], ['2026-09-21', 4, 60]]);
  const current = weeks.at(-1)!;
  assert.equal(current.current, true);
  assert.equal(current.byDay[2], 3600);
  assert.equal(current.days, 1);
  assert.equal(current.tasksDone, 1);
  assert.deepEqual([...current.byCourse], [['math', 1800], ['econ', 1800]]);
});

test('no sessions, no weeks', () => {
  assert.deepEqual(readTermWeeks([], [], '2026-09-01', null, TODAY), []);
});

test('the break after a semester is not a list of empty weeks', () => {
  const [START, END] = ['2026-08-31', '2026-12-18'];
  const fall = Array.from({ length: 16 }, (_, i) => addDays(START, i * 7)).map((day) => sat(day, day, 60));
  const today = '2027-01-08';
  const weeks = readTermWeeks(fall, [], START, END, today);
  assert.deepEqual([weeks.length, weeks[0].start, weeks.at(-1)!.start], [16, START, '2026-12-14']);

  // An hour in the break is listed, with no week number.
  const later = readTermWeeks([...fall, sat('break', '2026-12-29', 30)], [], START, END, today);
  assert.deepEqual(later.slice(-3).map((w) => [w.start, w.n]), [['2026-12-14', 16], ['2026-12-21', null], ['2026-12-28', null]]);
});

test('each course holds its own hours in the window, and when it was last studied', () => {
  const sessions = [sat('a', '2026-09-15', 180), sat('b', TODAY, 60), sat('c', '2026-09-16', 60, { courseId: 'econ' })];
  const [math, econ] = readStandings([course('math', 3), course('econ', 1)], sessions, weekWindows(TODAY).now);
  assert.deepEqual([math.seconds, math.sittings, math.lastStudied], [3600, 1, TODAY]);
  assert.deepEqual([econ.seconds, econ.sittings, econ.lastStudied], [0, 0, '2026-09-16']);
});

test('a timed block is spread across the hours it ran through', () => {
  const start = new Date(2026, 8, 21, 20, 30, 0); // Monday 8:30pm local
  const rhythm = readRhythm(
    [
      sat('a', '2026-09-21', 60, {
        segments: [{ kind: 'focus', ordinal: 1, startedAt: start.toISOString(), seconds: 3600, targetSeconds: null }],
      }),
      sat('b', '2026-09-22', 30),
    ],
    { from: '2026-09-21', to: TODAY },
  );
  assert.equal(rhythm.grid[0][20], 1800);
  assert.equal(rhythm.grid[0][21], 1800);
  assert.equal(rhythm.placed, 1);
  assert.equal(rhythm.byWeekday[1], 1800);
});

test('with a day that ends at 8am, the small hours sit on the day they belong to', () => {
  // Monday 4am local, a sitting the reader's day files under Sunday.
  const start = new Date(2026, 8, 28, 4, 0, 0);
  const rhythm = readRhythm(
    [
      sat('night', '2026-09-27', 60, {
        segments: [{ kind: 'focus', ordinal: 1, startedAt: start.toISOString(), seconds: 3600, targetSeconds: null }],
      }),
    ],
    { from: '2026-09-21', to: '2026-09-28' },
    8,
  );
  assert.equal(rhythm.startHour, 8);
  // Sunday's row, twenty hours after the day began at 8am.
  assert.equal(rhythm.grid[6][20], 3600);
  assert.equal(rhythm.peak?.day, 6);
  assert.equal(rhythm.peak?.hour, 4);
  assert.equal(rhythm.byWeekday[6], 3600);
});
