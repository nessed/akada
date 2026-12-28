// Work ticked after midnight, in a zone ahead of UTC: the stored instant is
// still the day before in UTC, and has to be filed on the student's own day.
process.env.TZ = 'Asia/Karachi';

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import type { Session, Task } from './data/types';
import { readSpan, readTermWeeks } from './stats-lens';

/** 1:30am on Monday 5 October in Lahore. */
const LATE = '2026-10-04T20:30:00Z';
const MONDAY = '2026-10-05';
const SUNDAY = '2026-10-04';

const sat = (date: string): Session => ({
  id: date, courseId: 'math', taskId: null, date, durationSeconds: 3600, note: '', createdAt: LATE,
});
const ticked = (patch: Partial<Task> = {}): Task => ({
  id: 't', courseId: 'math', title: 't', dueDate: null, priority: 'normal', completed: true,
  completedAt: LATE, createdAt: LATE, ...patch,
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

test('Stats puts it in this week, on this day', () => {
  const span = readSpan([], [ticked()], { from: MONDAY, to: MONDAY });
  assert.equal(span.tasksDone, 1);

  const weeks = readTermWeeks([sat(SUNDAY)], [ticked()], '2026-09-28', null, MONDAY);
  assert.deepEqual(weeks.map((w) => w.tasksDone), [0, 1]);
});

test('someone whose day ends at 5am finished it on Sunday', () => {
  endDayAt(5);
  assert.equal(readSpan([], [ticked()], { from: SUNDAY, to: SUNDAY }).tasksDone, 1);
});
