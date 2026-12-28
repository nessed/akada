// Work ticked after midnight, in a zone ahead of UTC: the stored instant is
// still the day before in UTC, and has to be filed on the student's own day.
process.env.TZ = 'Asia/Karachi';

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import type { Course, Session, Task } from './data/types';
import { readCredit } from './progression/credit';
import { readLadders } from './progression/impressions';
import { readRuns } from './progression/runs';
import { readWeekLedger } from './progression/weeks';
import { readSpan, readStandings, readTaskFlow, readTermWeeks, spanWindows } from './stats-lens';
import { studentDay } from './student-day';

/** 1:30am on Monday 5 October in Lahore. */
const LATE = '2026-10-04T20:30:00Z';
const MONDAY = '2026-10-05';
const SUNDAY = '2026-10-04';

const MATH: Course = {
  id: 'math', code: 'MATH', name: 'Calculus', color: '#A8B89B', weeklyGoalHours: 1, createdAt: LATE,
};
const ticked = (patch: Partial<Task> = {}): Task => ({
  id: 't', courseId: 'math', title: 't', dueDate: null, priority: 'normal', completed: true,
  completedAt: LATE, createdAt: LATE, ...patch,
});
const sat = (date: string, taskId: string | null = null): Session => ({
  id: date, courseId: 'math', taskId, date, durationSeconds: 3600, note: '', createdAt: LATE,
});

/** The day the reader's day ends at, as Settings stores it. */
function endDayAt(hour: number) {
  (globalThis as { window?: unknown }).window = {
    localStorage: { getItem: () => JSON.stringify({ dayEndingHour: hour }) },
  };
}
afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
});

test('credit files a late tick on the day it was made', () => {
  assert.deepEqual(readCredit([MATH], [], [ticked()]).map((d) => d.iso), [MONDAY]);
});

test('on a server, credit files it on the day it is told', () => {
  const day = studentDay({ timeZone: 'America/New_York', now: new Date(LATE) });
  assert.deepEqual(readCredit([MATH], [], [ticked()], day.dayOf).map((d) => d.iso), [SUNDAY]);
});

test('the week ledger counts it in the week that began at midnight', () => {
  const ledger = readCredit([MATH], [sat(SUNDAY), sat(MONDAY)], []);
  const weeks = readWeekLedger(ledger, readRuns([MATH], ledger, MONDAY).weeks, [ticked()]);
  assert.deepEqual(weeks.map((w) => [w.start, w.tasksDone]), [['2026-09-28', 0], [MONDAY, 1]]);
});

test('finished early is measured from the day it was finished', () => {
  const early = (dueDate: string) =>
    readLadders([MATH], [sat(MONDAY, 't')], [ticked({ dueDate })], [], new Map(), { weeks: [], best: 0 } as never)
      .find((ladder) => ladder.id === 'early')?.value;
  assert.equal(early('2026-10-07'), 0, 'two days ahead, not three');
  assert.equal(early('2026-10-08'), 1);
});

test('Stats puts it in this week, on this day', () => {
  const span = readSpan([], [ticked()], { from: MONDAY, to: MONDAY });
  assert.deepEqual([span.tasksDone, span.tasksAdded], [1, 1]);

  const weeks = readTermWeeks([], [ticked()], '2026-09-28', null, MONDAY);
  assert.deepEqual(weeks.map((w) => w.tasksDone), [0, 1]);

  const flow = readTaskFlow([ticked()], [], MONDAY).weeks.slice(-2);
  assert.deepEqual(flow.map((w) => [w.added, w.done]), [[0, 0], [1, 1]]);
});

test('a course added late on a Sunday night is not asked about the week before', () => {
  const nextWeek = '2026-10-14';
  const [math] = readStandings([MATH], [], spanWindows('week', nextWeek, null), nextWeek, null);
  assert.equal(math.weeksCounted, 1);
});

test('someone whose day ends at 5am finished it on Sunday', () => {
  endDayAt(5);
  assert.deepEqual(readCredit([MATH], [], [ticked()]).map((d) => d.iso), [SUNDAY]);
  assert.equal(readSpan([], [ticked()], { from: SUNDAY, to: SUNDAY }).tasksDone, 1);
});
