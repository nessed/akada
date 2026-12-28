import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Assessment, Session, Task } from './data';
import { comingUp, finalsToAsk, gradeProjection, gradeStanding, isSkipped, looksLikeReading, medianPace, preparesFor, readingPairs, readingRateDetail, workedTaskIds } from './derive';
import { isoDate } from './utils';

/** A calendar date `n` days from today, the way a due date is written. */
function day(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return isoDate(d);
}

function task(id: string, patch: Partial<Task> = {}): Task {
  return {
    id,
    courseId: 'course-a',
    title: id,
    dueDate: null,
    priority: 'normal',
    completed: false,
    completedAt: null,
    createdAt: `${day(-20)}T09:00:00.000Z`,
    ...patch,
  };
}

function session(courseId: string, daysAgo: number): Session {
  return {
    id: `${courseId}-${daysAgo}`,
    courseId,
    taskId: null,
    date: day(-daysAgo),
    durationSeconds: 1800,
    note: '',
    createdAt: `${day(-daysAgo)}T12:00:00.000Z`,
  };
}

function piece(id: string, weight: number, score: number | null, outOf = 100, group?: string): Assessment {
  return { id, label: id, weight, score, outOf, ...(group ? { group } : {}) };
}

test('a target already banked needs nothing more', () => {
  const p = gradeProjection({ assessments: [piece('mid', 60, 100), piece('fin', 40, null)] }, { target: 55 });
  assert.equal(p.target?.status, 'secured');
  assert.equal(p.floor, 60);
  assert.equal(p.ceiling, 100);
});

test('with everything marked the target is simply met or missed', () => {
  const p = gradeProjection({ assessments: [piece('mid', 50, 70), piece('fin', 50, 70)] }, { target: 80 });
  assert.equal(p.target?.neededAverage, null);
  assert.equal(p.target?.status, 'out_of_reach');
});

test('a drop rule trims an outstanding piece before anything is solved', () => {
  const quizzes = [piece('q1', 10, 90, 100, 'q'), piece('q2', 10, null, 100, 'q'), piece('q3', 10, null, 100, 'q')];
  const p = gradeProjection(
    { assessments: [...quizzes, piece('fin', 70, null)], grading: { dropRules: [{ group: 'q', keep: 2 }] } },
    { target: 90 },
  );
  // Best 2 of 3 counts 20, so the course totals 90 and one quiz slot is open.
  assert.equal(p.standing.total, 90);
  assert.equal(p.outstanding.length, 2);
  // 9 banked from the quiz at 90, plus the 80 still open, out of 90.
  assert.equal(Math.round((p.ceiling ?? 0) * 10) / 10, 98.9);
});

test('a group always loses exactly size minus keep, whichever pieces are back', () => {
  const papers = (scores: (number | null)[]) =>
    scores.map((score, i) => piece(`p${i + 1}`, 6, score, 12, 'rp'));
  const course = (scores: (number | null)[]) => ({
    assessments: [...papers(scores), piece('rest', 70, null)],
    grading: { dropRules: [{ group: 'rp', keep: 5 }] },
  });
  // Best 5 of 7 at 6 each is 30, so the course is 100 at every point in term.
  // The worst marks already in go first, and one mark always stays: of two
  // back, the lower goes, and the other drop comes off a paper still to come.
  const late = gradeStanding(course([null, null, null, null, null, 9, 12]));
  assert.equal(late.total, 100);
  assert.deepEqual(late.dropped.sort(), ['p1', 'p6']);
  // Six of seven back: the two worst marks go, whatever is still out counts.
  const six = gradeStanding(course([2, 10, 10, 10, 10, 10, null]));
  assert.equal(six.total, 100);
  assert.deepEqual(six.dropped.sort(), ['p1', 'p2']);
  assert.equal(six.percent, 83);
  // Four back, two of them bad: those two are the dropped ones, not the
  // papers that have not happened.
  const four = gradeStanding(course([6, 2, 12, 12, null, null, null]));
  assert.equal(four.total, 100);
  assert.deepEqual(four.dropped.sort(), ['p1', 'p2']);
  assert.equal(four.percent, 100);
});

test('nothing is crossed out until a mark is there to drop', () => {
  const quizzes = (scores: (number | null)[]) => ({
    assessments: scores.map((score, i) => piece(`q${i + 1}`, 5, score, 10, 'quiz')),
    grading: { dropRules: [{ group: 'quiz', keep: 5 }] },
  });
  const none = gradeStanding(quizzes([null, null, null, null, null, null]));
  assert.deepEqual(none.struck, []);
  // The sum still leaves one out, so best 5 of 6 at 5 each is 25.
  assert.equal(none.total, 25);
  assert.deepEqual(gradeStanding(quizzes([4, null, null, null, null, null])).struck, []);
  assert.deepEqual(gradeStanding(quizzes([4, 9, null, null, null, null])).struck, ['q1']);
});

test('the reading rate says when it is only the default', () => {
  assert.deepEqual(readingRateDetail([], []), { pagesPerHour: 20, measured: false, pagesRead: 0, hoursRead: 0, readings: 0 });
});

const reading = (id: string, pages: number, patch: Partial<Task> = {}): Task =>
  task(id, { kind: 'reading', pages, completed: true, completedAt: `${day(-1)}T10:00:00.000Z`, ...patch });
const on = (taskId: string, seconds: number) => ({ taskId, durationSeconds: seconds });

test('one timed reading is not a pace; three are', () => {
  const one = readingRateDetail([reading('a', 50)], [on('a', 7200)]);
  assert.equal(one.measured, false);
  assert.equal(one.pagesPerHour, 20);
  const three = readingRateDetail(
    [reading('a', 50), reading('b', 30), reading('c', 40)],
    [on('a', 7200), on('b', 3600), on('c', 3600)],
  );
  assert.equal(three.measured, true);
  // 25, 30 and 40 pages an hour: the median, not the pooled 120 over 4h.
  assert.equal(three.pagesPerHour, 30);
});

test('pages ticked without time on them never feed the pace', () => {
  const pairs = readingPairs(
    [reading('timed', 30), reading('ticked', 400), reading('skipped', 30, { completedVia: 'skip' })],
    [on('timed', 3600), on('skipped', 3600), on('elsewhere', 3600)],
  );
  assert.deepEqual(pairs.map((p) => p.taskId), ['timed']);
});

test('a reading timed on its note counts when no session names it', () => {
  const pairs = readingPairs([reading('noted', 20)], [], [{ taskId: 'noted', reads: [{ seconds: 1800 }] }]);
  assert.equal(pairs[0]?.pagesPerHour, 40);
});

test('each reading is held between 2 and 120 pages an hour', () => {
  const pairs = readingPairs([reading('skim', 200), reading('slow', 1)], [on('skim', 300), on('slow', 36000)]);
  assert.deepEqual(pairs.map((p) => p.pagesPerHour), [120, 2]);
  assert.equal(medianPace([]), null);
  // One 200-page skim beside two honest readings does not move the median off them.
  assert.equal(medianPace([{ pagesPerHour: 120 }, { pagesPerHour: 25 }, { pagesPerHour: 30 }]), 30);
});

test('a finished task is worked only when time was logged against it', () => {
  const ticked = task('ticked', { completed: true, completedAt: `${day(-1)}T10:00:00.000Z` });
  const timed = task('timed', { completed: true, completedAt: `${day(-1)}T10:00:00.000Z` });
  const read = task('read', { completed: true, completedAt: `${day(-1)}T10:00:00.000Z` });
  const open = task('open');
  const sessions = [
    { ...session('course-a', 1), taskId: 'timed' },
    { ...session('course-a', 1), taskId: 'open' },
  ];
  const notes = [{ taskId: 'read', reads: [{ seconds: 600, words: 2000, at: day(-1) }] }];
  const worked = workedTaskIds([ticked, timed, read, open], sessions, notes);
  assert.deepEqual([...worked].sort(), ['read', 'timed']);
});

test('a note with no kept read-through does not make its task worked', () => {
  const done = task('done', { completed: true });
  assert.equal(workedTaskIds([done], [], [{ taskId: 'done', reads: [] }]).size, 0);
});

test('a session of no length is not time logged', () => {
  const done = task('done', { completed: true });
  const empty = { ...session('course-a', 1), taskId: 'done', durationSeconds: 0 };
  assert.equal(workedTaskIds([done], [empty]).size, 0);
});

test('a skipped task is never worked, whatever time went on it', () => {
  const skipped = task('skipped', { completed: true, completedVia: 'skip' });
  assert.equal(isSkipped(skipped), true);
  assert.equal(isSkipped({ ...skipped, completed: false }), false);
  const sessions = [{ ...session('course-a', 1), taskId: 'skipped' }];
  assert.equal(workedTaskIds([skipped], sessions).size, 0);
});

test('finished through the log sheet and timed is worked like any other', () => {
  const done = task('done', { completed: true, completedVia: 'session' });
  const sessions = [{ ...session('course-a', 1), taskId: 'done' }];
  assert.deepEqual([...workedTaskIds([done], sessions)], ['done']);
});

test('Coming shows the soonest dated work, weight or no weight', () => {
  const ids = (tasks: Task[]) => comingUp(tasks, []).map((c) => c.task.id);
  const draft = task('draft', { dueDate: day(3) });
  const essay = task('essay', { dueDate: day(17), weight: 20 });
  const midterm = task('midterm', { dueDate: day(40), kind: 'exam' });
  const final = task('final', { dueDate: day(90), kind: 'exam', weight: 40 });
  assert.deepEqual(ids([final, midterm, essay, draft]), ['draft', 'essay', 'midterm']);
  // A pile of small work keeps the last place for the next one that counts.
  const sheets = [1, 2, 3, 4].map((n) => task(`ps${n}`, { dueDate: day(n) }));
  assert.deepEqual(ids([midterm, ...sheets]), ['ps1', 'ps2', 'midterm']);
  assert.deepEqual(ids(sheets), ['ps1', 'ps2', 'ps3']);
  // Weighted work does not push the next exam off either.
  const quizzes = [1, 2, 3].map((n) => task(`quiz${n}`, { dueDate: day(n), weight: 2 }));
  assert.deepEqual(ids([midterm, final, ...quizzes]), ['quiz1', 'quiz2', 'midterm']);
  // Readings are in the line of pages; late, done and undated work is elsewhere.
  assert.deepEqual(
    ids([
      task('reading', { dueDate: day(1), kind: 'reading', pages: 20 }),
      task('late', { dueDate: day(-1) }),
      task('done', { dueDate: day(1), completed: true }),
      task('undated', { dueDate: null }),
    ]),
    [],
  );
});

test('the last month asks for a final only where one is really missing', () => {
  const ids = (tasks: Task[]) => finalsToAsk([{ id: 'course-a' }], tasks, day(0)).map((c) => c.id);
  assert.deepEqual(ids([task('ps')]), ['course-a']);
  // A course with nothing in it has its own line.
  assert.deepEqual(ids([]), []);
  // Dated, or on the list with no date ("To sort out" names that one), or past.
  assert.deepEqual(ids([task('f', { title: 'Final', kind: 'exam', dueDate: day(9) })]), []);
  assert.deepEqual(ids([task('f', { title: 'Final exam', kind: 'exam' })]), []);
  assert.deepEqual(ids([task('f', { title: 'End of semester paper' })]), []);
  assert.deepEqual(ids([task('f', { title: 'Finals', completed: true, dueDate: day(-1) })]), []);
  // An exam still ahead is the final under another name; a midterm gone is not.
  assert.deepEqual(ids([task('e', { title: 'Exam 3', kind: 'exam', dueDate: day(12) })]), []);
  assert.deepEqual(ids([task('m', { title: 'Midterm', kind: 'exam', dueDate: day(-30) })]), ['course-a']);
});

test('the ways a reading announces itself on a real list are recognised', () => {
  for (const title of [
    'Read Machiavelli, The Prince, Ch 15 and 18 — Session 7',
    'Read: de Carvalho, Leira, Hobson (2011) - The Myths That Your Teachers Still Tell You about 1648 and 1919',
    'Mearsheimer (2011), Imperial by Design — done with Claude',
    'Todaro & Smith Ch. 1 — Introducing Economic Development',
    'read the textbook ch 1',
  ]) {
    assert.ok(looksLikeReading({ title, kind: 'task' }), title);
  }
  for (const title of [
    'Problem Set 2',
    'Get notes from classmate for both missed classes',
    'Watch Strategic Communication Part 1 lecture + make notes, bring to class',
    'HBS 1.4 Functional Models — do all example questions',
  ]) {
    assert.ok(!looksLikeReading({ title, kind: 'task' }), title);
  }
  assert.ok(looksLikeReading({ title: 'Anything at all', kind: 'reading' }));
  assert.ok(!looksLikeReading({ title: 'Midterm (2026)', kind: 'exam' }));
});

test('work that names a chapter is not the reading of it, unless someone says so', () => {
  assert.ok(!looksLikeReading({ title: 'Practice response paper: Thucydides (Mytilene + Melos) + Machiavelli Ch 15 & 18', kind: 'task' }));
  assert.ok(!looksLikeReading({ title: 'Watch the Ch 3 lecture', kind: 'task' }));
  assert.ok(looksLikeReading({ title: 'Practice reading: Ch 3', kind: 'reading' }));
});

test('work named as work is not a reading, whatever chapter it cites', () => {
  for (const title of [
    'Ch 3 problem set', 'Chapter 4 pset', 'PS 2: Ch 5', 'Homework on Ch 6', 'HW3 (2024)',
    'Assignment 1, chapter 2', 'Quiz on Ch 7', 'Lab 4: Ch 3 lists', 'Tutorial 2 ch 1', 'Exercises Ch 9',
  ]) {
    assert.equal(looksLikeReading({ kind: 'task', title }), false, title);
  }
  assert.equal(looksLikeReading({ kind: 'reading', title: 'Lab manual Ch 1' }), true);
  assert.equal(looksLikeReading({ kind: 'task', title: 'Read Mankiw Ch 4' }), true);
});

test('what is prepared for: a fifth of the course, or an unweighted midterm; not a quiz', () => {
  const piece = (patch: Partial<Task>) => preparesFor(task('Response paper', patch));
  assert.equal(piece({ weight: 10 }), false);
  assert.equal(piece({ weight: 20 }), true);
  assert.equal(piece({ kind: 'exam', title: 'Midterm I' }), true, 'an exam nobody weighted');
  assert.equal(piece({ kind: 'exam', title: 'Final Exam', weight: 40 }), true);
  assert.equal(piece({ kind: 'exam', title: 'Quiz 3', weight: 2 }), false, 'a weighted quiz');
  assert.equal(piece({ kind: 'exam', title: 'Quiz 3' }), false, 'an unweighted quiz');
});
