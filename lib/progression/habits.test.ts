import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Course, Session, SessionSegment } from '../data/types';
import { readHabits, usualStopOffset } from './habits';
import { readObservations, pickMarginNote } from './observations';

/**
 * What the term teaches, checked at the seams: a habit is withheld until
 * there is enough behind it, the reach becomes the reader's own, and the
 * notes say what the rows say.
 */

const MATH: Course = {
  id: 'math',
  code: 'MATH',
  name: 'Calculus',
  color: '#A8B89B',
  weeklyGoalHours: 6,
  createdAt: '2026-09-01T00:00:00.000Z',
};

let n = 0;
/** A sitting timed in the app on `date`, starting at `hour` local, of the given blocks. */
function timed(
  courseId: string,
  date: string,
  hour: number,
  blocks: { minutes: number; target?: number }[],
  breaks: { minutes: number; target?: number }[] = [],
  note = '',
): Session {
  n += 1;
  const start = new Date(`${date}T${String(hour).padStart(2, '0')}:00:00`);
  const segments: SessionSegment[] = [];
  let cursor = start.getTime();
  blocks.forEach((b, i) => {
    segments.push({
      kind: 'focus',
      ordinal: segments.length + 1,
      startedAt: new Date(cursor).toISOString(),
      seconds: b.minutes * 60,
      targetSeconds: b.target ? b.target * 60 : null,
    });
    cursor += b.minutes * 60_000;
    const rest = breaks[i];
    if (rest) {
      segments.push({
        kind: 'break',
        ordinal: segments.length + 1,
        startedAt: new Date(cursor).toISOString(),
        seconds: rest.minutes * 60,
        targetSeconds: rest.target ? rest.target * 60 : null,
      });
      cursor += rest.minutes * 60_000;
    }
  });
  const focus = blocks.reduce((a, b) => a + b.minutes, 0) * 60;
  return {
    id: `s${n}`,
    courseId,
    taskId: null,
    date,
    durationSeconds: focus,
    note,
    createdAt: new Date(cursor).toISOString(),
    breakSeconds: breaks.reduce((a, b) => a + b.minutes, 0) * 60,
    segments,
  };
}

const DATES = ['2026-09-07', '2026-09-08', '2026-09-09', '2026-09-14', '2026-09-15', '2026-09-16', '2026-09-21'];

test('nothing is claimed from too few sittings, and the reach stays the shipped one', () => {
  const habits = readHabits([MATH], [timed('math', DATES[0], 20, [{ minutes: 40 }])], []);
  assert.equal(habits.sittings.n, 1);
  assert.equal(habits.reachIsOwn, false);
  assert.equal(habits.reach, 50 * 60);
  assert.equal(habits.peak, null);
  const notes = readObservations({ habits, courses: [MATH], now: new Date('2026-09-21T20:30:00'), loggedToday: false });
  assert.deepEqual(notes, []);
});

test('enough evening sittings make an evening, a usual block, and a reach of the reader\'s own', () => {
  const sessions = DATES.map((d) =>
    timed('math', d, 20, [{ minutes: 35, target: 25 }, { minutes: 30, target: 25 }], [{ minutes: 9, target: 5 }]),
  );
  const habits = readHabits([MATH], sessions, []);
  assert.equal(habits.sittings.n, 7);
  assert.equal(habits.reachIsOwn, true);
  // Every sitting is 65 minutes, so the upper quartile is 65 and the reach is that.
  assert.equal(habits.reach, 65 * 60);
  assert.ok(habits.peak && habits.peak.start >= 19 && habits.peak.start <= 20);
  assert.equal(habits.byCourse.get('math')?.blocks.n, 14);
  assert.equal(habits.byCourse.get('math')?.overrun.over, 14);

  const notes = readObservations({ habits, courses: [MATH], now: new Date('2026-09-21T20:30:00'), loggedToday: false });
  const ids = notes.map((o) => o.id);
  assert.ok(ids.includes('overrun:math'));
  // Fourteen blocks alternating 35 and 30: the median is 32.5, said to the nearest five.
  assert.equal(notes.find((o) => o.id === 'blocks:math')?.text, 'MATH blocks usually last 35 minutes');
  // Before anything is logged today, the course that opens the day is current, and wins the margin.
  assert.equal(pickMarginNote(notes, '2026-09-21', 'math')?.id, 'opens:math');
  const later = readObservations({ habits, courses: [MATH], now: new Date('2026-09-21T20:30:00'), loggedToday: true });
  assert.ok(!later.some((o) => o.now));
});

test('a sitting logged days after the fact is not placed on the clock', () => {
  const late: Session = {
    id: 'late',
    courseId: 'math',
    taskId: null,
    date: '2026-09-01',
    durationSeconds: 3600,
    note: '',
    createdAt: '2026-09-05T09:00:00.000Z',
  };
  const habits = readHabits([MATH], [late], []);
  assert.equal(habits.hours.reduce((a, b) => a + b, 0), 0);
  assert.equal(habits.sittings.n, 1);
});

/* ── The part of the term that predates all of this ────────────────────── */

/** A sitting with no chain: logged before continuous mode, or through MCP. */
function flat(courseId: string, date: string, minutes: number, restMinutes = 0): Session {
  n += 1;
  return {
    id: `f${n}`,
    courseId,
    taskId: null,
    date,
    durationSeconds: minutes * 60,
    note: '',
    createdAt: `${date}T21:00:00.000Z`,
    ...(restMinutes ? { breakSeconds: restMinutes * 60 } : {}),
  };
}

test('a term recorded before continuous mode still reads as blocks, and says so', () => {
  const sessions = DATES.map((d) => flat('math', d, 50));
  const habits = readHabits([MATH], sessions, []);
  assert.equal(habits.blocksFrom, 'sittings');
  assert.equal(habits.blocks.n, 7);
  assert.equal(habits.blocks.median, 50 * 60);
  assert.equal(habits.flatSittings, 7);
  assert.equal(habits.timedSittings, 0);
  assert.equal(habits.byCourse.get('math')?.blocksFrom, 'sittings');

  // The margin says stretches rather than blocks, because that is what was read.
  const notes = readObservations({ habits, courses: [MATH], now: new Date('2026-09-21T12:00:00'), loggedToday: true });
  assert.equal(notes.find((o) => o.id === 'blocks:math')?.text, 'MATH sessions usually last 50 minutes');
});

test('once there are enough timed blocks, the chainless history stops standing in', () => {
  const history = DATES.map((d) => flat('math', d, 120));
  const timedSittings = ['2026-09-22', '2026-09-23'].map((d) =>
    timed('math', d, 20, [{ minutes: 25 }, { minutes: 25 }]),
  );
  const habits = readHabits([MATH], [...history, ...timedSittings], []);
  assert.equal(habits.blocksFrom, 'timed');
  assert.equal(habits.blocks.n, 4);
  // The two hour claims are nowhere in the figure.
  assert.equal(habits.blocks.median, 25 * 60);
  // They are still sittings, and still shape the reach.
  assert.equal(habits.sittings.n, 9);
});

test('a chainless sitting that reports rest is not read as one unbroken stretch', () => {
  const habits = readHabits([MATH], DATES.map((d) => flat('math', d, 90, 15)), []);
  assert.equal(habits.blocks.n, 0);
  assert.equal(habits.blocksFrom, null);
  assert.equal(habits.flatSittings, 0);
  assert.equal(habits.sittings.n, 7, 'it is still a sitting');
});

test('a course pace is the median of its readings, not one pooled ratio', () => {
  const reading = (id: string, pages: number) => ({
    id, courseId: 'math', title: id, dueDate: null, priority: 'normal' as const,
    completed: true, completedAt: '2026-09-10T10:00:00.000Z', createdAt: '2026-09-01T00:00:00.000Z',
    kind: 'reading' as const, pages,
  });
  const on = (taskId: string, minutes: number): Session => ({
    ...timed('math', '2026-09-10', 10, [{ minutes }]), taskId,
  });
  // A 200-page tick with five minutes on it beside two honest readings.
  const habits = readHabits(
    [MATH],
    [on('skim', 5), on('a', 60), on('b', 60)],
    [reading('skim', 200), reading('a', 30), reading('b', 20), reading('ticked', 500)],
  );
  assert.equal(habits.byCourse.get('math')?.pagesPerHour, 30);
});

test('a sitting logged after the fact is never put on the clock', () => {
  // Nine chainless sittings all saved at 11pm: nothing is placed, so no peak.
  const late = DATES.slice(0, 7).map((date, i) => ({
    ...timed('math', date, 23, [{ minutes: 60 }]),
    id: `late-${i}`,
    segments: [],
    breakSeconds: 0,
  }));
  const habits = readHabits([MATH], late, []);
  assert.equal(habits.placedSittings, 0);
  assert.equal(habits.peak, null);
  assert.equal(habits.hours.reduce((a, b) => a + b, 0), 0);
});

test('a peak needs five timed sittings across three days', () => {
  const twoDays = [0, 1, 2, 3, 4].map((i) => timed('math', DATES[i % 2], 20, [{ minutes: 40 }]));
  assert.equal(readHabits([MATH], twoDays, []).peak, null);
  const threeDays = [0, 1, 2, 3, 4].map((i) => timed('math', DATES[i % 3], 20, [{ minutes: 40 }]));
  assert.ok(readHabits([MATH], threeDays, []).peak);
});

test('a sitting over four hours or closed for the reader moves no median', () => {
  const usual = [0, 1, 2, 3, 4].map((i) => timed('math', DATES[i], 18, [{ minutes: 45 }]));
  const forgotten = timed('math', DATES[5], 18, [{ minutes: 300 }]);
  const held = { ...timed('math', DATES[6], 18, [{ minutes: 180 }]), recovery: 'idle' as const };
  const habits = readHabits([MATH], [...usual, forgotten, held], []);
  assert.equal(habits.sittings.n, 5);
  assert.equal(habits.sittings.median, 45 * 60);
});

test('the usual stop is where nine tenths of the placed focus is done', () => {
  // Nine evenings done by nine, and one night that ran on past eleven: the
  // one late night is the exception a usual stop leaves out.
  const evenings = [...DATES, DATES[0], DATES[1]].map((date) => timed('math', date, 20, [{ minutes: 40 }]));
  const late = timed('math', DATES[2], 23, [{ minutes: 40 }]);
  const habits = readHabits([MATH], [...evenings, late], []);
  assert.equal(habits.placedSittings, 10);
  assert.equal(usualStopOffset(habits.hours, habits.placedSittings, 0), 21);

  // Four evenings at eight and one at ten: the eight o'clocks are four fifths
  // of it, short of nine tenths, so the evening runs to the end of the ten.
  const mixed = readHabits(
    [MATH],
    [...DATES.slice(0, 4).map((date) => timed('math', date, 20, [{ minutes: 40 }])), timed('math', DATES[4], 22, [{ minutes: 40 }])],
    [],
  );
  assert.equal(usualStopOffset(mixed.hours, mixed.placedSittings, 0), 23);
});

test('there is no usual stop under five placed sittings, or with nothing placed', () => {
  const four = readHabits([MATH], DATES.slice(0, 4).map((date) => timed('math', date, 20, [{ minutes: 40 }])), []);
  assert.equal(four.placedSittings, 4);
  assert.equal(usualStopOffset(four.hours, four.placedSittings, 0), null);
  assert.equal(usualStopOffset(new Array(24).fill(0), 9, 0), null);
});

test('the usual stop is counted from the hour the reader\'s day ends', () => {
  // A night owl: an hour and a half from eleven, into the small hours.
  const owl = readHabits([MATH], DATES.slice(0, 5).map((date) => timed('math', date, 23, [{ minutes: 90 }])), []);
  // With the day ending at midnight, the half hour after it opens the day
  // and the evening only finishes at its very end: no stop before the day's.
  assert.equal(usualStopOffset(owl.hours, owl.placedSittings, 0), 24);
  // With the day ending at 4am, the evening ends at 1am, 21 hours on.
  assert.equal(usualStopOffset(owl.hours, owl.placedSittings, 4), 21);

  // The same evenings read from a later start give the same clock hour.
  const hours = new Array(24).fill(0);
  hours[21] = 5 * 3600;
  hours[22] = 5 * 3600;
  assert.equal(usualStopOffset(hours, 5, 0), 23);
  assert.equal(usualStopOffset(hours, 5, 2), 21);
});
