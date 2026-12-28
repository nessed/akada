import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shiftDate } from '@/lib/student-day';
import { nextTerm, upcomingTerms } from '@/lib/terms';
import { AddCoursesInput, UpdateCourseInput, addCoursesTool, findCourseTool, updateCourseTool } from './course-tools';
import { deleteItemsTool } from './delete-tool';

type Row = Record<string, unknown>;
type Tables = Record<string, Row[]>;
type Failure = { code: string; message: string };

const ME = 'user-1';
const token = { userId: ME, supabaseAccessToken: 'x' } as never;

/**
 * Enough of the database for these tools: the filters they use, the unique
 * index on (user, term, code), and the cascade a deleted course sets off.
 * `fail` refuses one kind of write on one table, for what happens partway.
 * `missing` is columns the project does not have. `before` runs ahead of a
 * write, for another call getting in first. `writes` is what was changed.
 */
function fakeDb(
  tables: Tables,
  options: { fail?: Record<string, Failure>; missing?: string[]; before?: (write: string) => void; accountName?: string } = {},
) {
  const writes: string[] = [];
  let made = 0;
  const db = {
    auth: { getUser: async () => ({ data: { user: { user_metadata: { display_name: options.accountName } } } }) },
    from(table: string) {
      const store = () => (tables[table] ??= []);
      const filters: ((row: Row) => boolean)[] = [];
      let act: () => { data: Row[] | null; error: Failure | null } = () => ({ data: store().filter((row) => filters.every((f) => f(row))), error: null });
      const writing = (kind: string, run: () => { data: Row[] | null; error: Failure | null }) => {
        act = () => {
          options.before?.(`${table}.${kind}`);
          const refused = options.fail?.[`${table}.${kind}`];
          if (refused) return { data: null, error: refused };
          const done = run();
          if (!done.error && done.data?.length) writes.push(`${table}.${kind}`);
          return done;
        };
        return builder;
      };
      const matching = () => store().filter((row) => filters.every((f) => f(row)));
      const add = (rows: Row[]) => {
        const unknown = rows.flatMap((row) => Object.keys(row)).find((column) => options.missing?.includes(column));
        if (unknown) return { data: null, error: { code: 'PGRST204', message: `no ${unknown}` } };
        const code = (row: Row) => `${row.user_id}|${row.semester_id}|${String(row.code).toUpperCase()}`;
        if (table === 'courses' && rows.some((row) => store().some((held) => code(held) === code(row)))) {
          return { data: null, error: { code: '23505', message: 'duplicate key' } };
        }
        const stamped = rows.map((row) => ({ id: `${table}-${(made += 1)}`, created_at: new Date().toISOString(), ...row }));
        store().push(...stamped);
        return { data: stamped, error: null };
      };
      const settled = () => {
        const { data, error } = act();
        return { data: data?.map((row) => ({ ...row })) ?? null, error };
      };
      const builder = {
        select: () => builder,
        eq: (column: string, value: unknown) => (filters.push((row) => row[column] === value), builder),
        in: (column: string, values: unknown[]) => (filters.push((row) => values.includes(row[column])), builder),
        is: (column: string, value: unknown) => (filters.push((row) => (row[column] ?? null) === value), builder),
        insert: (input: Row | Row[]) => writing('insert', () => add(Array.isArray(input) ? input : [input])),
        upsert: (row: Row) =>
          writing('upsert', () => (store().some((held) => held.user_id === row.user_id) ? { data: [], error: null } : add([row]))),
        update: (patch: Row) =>
          writing('update', () => {
            const rows = matching();
            rows.forEach((row) => Object.assign(row, patch));
            return { data: rows, error: null };
          }),
        delete: () =>
          writing('delete', () => {
            const gone = matching();
            tables[table] = store().filter((row) => !gone.includes(row));
            if (table === 'courses') {
              const ids = gone.map((row) => row.id);
              for (const child of ['tasks', 'sessions']) tables[child] = (tables[child] ?? []).filter((row) => !ids.includes(row.course_id));
            }
            return { data: gone, error: null };
          }),
        single: async () => { const { data, error } = settled(); return { data: data?.[0] ?? null, error }; },
        maybeSingle: async () => { const { data, error } = settled(); return { data: data?.[0] ?? null, error }; },
        then: (resolve: (value: unknown) => unknown) => Promise.resolve(settled()).then(resolve),
      };
      return builder;
    },
  };
  return Object.assign(db as never as object, { writes, tables }) as never as { writes: string[]; tables: Tables };
}

type Reply = { isError?: boolean; content: { text: string }[]; structuredContent?: Record<string, any> };
const add = async (db: unknown, input: unknown) => (await addCoursesTool(token, AddCoursesInput.parse(input), db as never)) as Reply;
const text = (reply: Reply) => reply.content[0].text;

const today = new Date().toISOString().slice(0, 10);
const [current] = upcomingTerms(today, 1);
const LATER = nextTerm(today, current.label);

/** A student on `label` with one course in it. */
function onTerm(label: string, dates: { start: string; end: string } | null, codes = ['MATH 101']): Tables {
  return {
    user_settings: [{ user_id: ME, active_semester_id: 't1', onboarding_complete: true }],
    semesters: [{ id: 't1', user_id: ME, label, start_date: dates?.start ?? null, end_date: dates?.end ?? null, created_at: '2026-09-01T00:00:00Z' }],
    courses: codes.map((code, i) => ({ id: `c${i}`, user_id: ME, semester_id: 't1', code, name: code, color: '#A8B89B', weekly_goal_hours: 6, credits: 3, sort_order: i })),
  };
}

test('an empty Akada gets its term, its courses and a finished setup in one call', async () => {
  const db = fakeDb({}, { accountName: 'Sana' });
  const reply = await add(db, { courses: [{ code: 'econ100' }, { code: 'CS 200', weekly_goal_hours: 5 }] });
  assert.ok(!reply.isError, text(reply));
  const [term] = db.tables.semesters;
  assert.deepEqual([term.label, term.start_date, term.end_date, term.user_id], [current.label, current.start, current.end, ME]);
  assert.deepEqual(db.tables.user_settings.map((r) => [r.active_semester_id, r.onboarding_complete, r.display_name]), [[term.id, true, 'Sana']]);
  const [econ, cs] = db.tables.courses;
  // Code as the list prints it, name and credits off the list, two hours a credit.
  assert.equal(econ.code, 'ECON 100');
  assert.ok(String(econ.name).length > 3);
  assert.equal(econ.weekly_goal_hours, Number(econ.credits) * 2);
  assert.equal(cs.weekly_goal_hours, 5);
  assert.ok(db.tables.courses.every((c) => c.semester_id === term.id && c.user_id === ME));
  assert.notEqual(econ.color, cs.color);
  assert.deepEqual([econ.sort_order, cs.sort_order], [0, 1]);
  assert.deepEqual(reply.structuredContent?.filled_from_lums_list, ['ECON 100', 'CS 200']);
});

test('sending it again adds nothing, however the code is spaced', async () => {
  const db = fakeDb({});
  await add(db, { courses: [{ code: 'CS 200' }] });
  const before = db.writes.length;
  const again = await add(db, { courses: [{ code: 'cs200' }, { code: 'CS-200' }] });
  assert.equal(db.tables.semesters.length, 1);
  assert.equal(db.tables.courses.length, 1);
  assert.equal(db.writes.length, before);
  assert.deepEqual(again.structuredContent?.added, []);
  assert.equal(again.structuredContent?.skipped[0].code, 'CS 200');
});

test('another university: its own dates, its own names, and no LUMS list', async () => {
  const start = shiftDate(today, 21);
  const end = shiftDate(today, 140);
  const db = fakeDb({});
  const term = { label: 'Spring at FAST', start, end };
  // CS 200 is a LUMS code, and means something else there.
  const unnamed = await add(db, { term, courses: [{ code: 'CS 200' }, { code: 'NS1001', name: 'Applied Physics' }] });
  assert.equal(unnamed.isError, true);
  assert.match(text(unnamed), /name is needed for: CS 200\..*Nothing was added/);
  assert.deepEqual(db.writes, []);

  const reply = await add(db, { term, courses: [{ code: 'CS1002', name: 'Programming Fundamentals', credits: 3 }, { code: 'NS1001', name: 'Applied Physics' }] });
  assert.ok(!reply.isError, text(reply));
  assert.deepEqual([db.tables.semesters[0].label, db.tables.semesters[0].start_date, db.tables.semesters[0].end_date], ['Spring at FAST', start, end]);
  assert.deepEqual(db.tables.courses.map((c) => [c.code, c.name, c.credits, c.weekly_goal_hours]), [
    ['CS1002', 'Programming Fundamentals', 3, 6],
    // Credits nobody gave are not made up.
    ['NS1001', 'Applied Physics', null, 8],
  ]);
  assert.equal(reply.structuredContent?.filled_from_lums_list, undefined);
});

test('a code the list does not have needs a name, and nothing is written without one', async () => {
  const db = fakeDb({});
  const reply = await add(db, { courses: [{ code: 'CS 200' }, { code: 'ZZZ 999' }] });
  assert.match(text(reply), /Not in the LUMS list, so a name is needed: ZZZ 999\./);
  assert.deepEqual(db.writes, []);
});

test('a term with courses in it takes more, after the ones there, and is never swapped', async () => {
  const db = fakeDb(onTerm(current.label, current));
  const reply = await add(db, { courses: [{ code: 'MATH101' }, { code: 'CS 200' }] });
  assert.equal(db.tables.courses.length, 2);
  assert.equal(db.tables.courses[1].semester_id, 't1');
  assert.equal(db.tables.courses[1].sort_order, 1);
  assert.notEqual(db.tables.courses[1].color, '#A8B89B');
  assert.equal(reply.structuredContent?.skipped.length, 1);

  const next = await add(db, { term: { label: LATER.label }, courses: [{ code: 'ECON 100' }] });
  assert.equal(next.isError, true);
  assert.match(text(next), new RegExp(`still in ${current.label}, until ${current.end}.*Settings, Semester, Start new semester`));
  assert.equal(db.tables.courses.length, 2);
  assert.equal(db.tables.semesters.length, 1);
  assert.equal(db.tables.user_settings[0].active_semester_id, 't1');
});

test('the same term by another spelling is the same term, and its dates are kept', async () => {
  const db = fakeDb(onTerm('Spring 2027', { start: '2027-01-11', end: '2027-05-14' }));
  const reply = await add(db, { term: { label: 'spring semester 2027', start: '2027-01-18', end: '2027-05-22' }, courses: [{ code: 'NS1001', name: 'Applied Physics' }] });
  assert.ok(!reply.isError, text(reply));
  assert.equal(db.tables.semesters[0].start_date, '2027-01-11');
  assert.match(text(reply), /keeps the dates it has in Akada, 2027-01-11 to 2027-05-14/);
});

test('the blank term the app makes on its own becomes the current one', async () => {
  const tables = onTerm(current.label, null, []);
  const made = new Date();
  const season = made.getMonth() <= 4 ? 'Spring' : made.getMonth() <= 7 ? 'Summer' : 'Fall';
  tables.semesters[0] = { ...tables.semesters[0], label: `${season} ${made.getFullYear()}`, created_at: made.toISOString() };
  tables.user_settings[0].onboarding_complete = false;
  const db = fakeDb(tables);
  await add(db, { courses: [{ code: 'CS 200' }] });
  assert.equal(db.tables.semesters.length, 1);
  assert.deepEqual([db.tables.semesters[0].label, db.tables.semesters[0].end_date], [current.label, current.end]);
  assert.equal(db.tables.user_settings[0].onboarding_complete, true);
});

test('a term the student named themselves is left alone, empty or not', async () => {
  const db = fakeDb(onTerm('Thesis year', null, []));
  await add(db, { courses: [{ code: 'CS 200' }] });
  assert.deepEqual([db.tables.semesters[0].label, db.tables.semesters[0].end_date], ['Thesis year', null]);
});

test('a term left behind by a call that failed is picked up, not made twice', async () => {
  const db = fakeDb({}, { fail: { 'user_settings.update': { code: '500', message: 'down' } } });
  assert.equal((await add(db, { courses: [{ code: 'CS 200' }] })).isError, true);
  assert.equal(db.tables.semesters.length, 1);
  const again = fakeDb(db.tables);
  const reply = await add(again, { courses: [{ code: 'CS 200' }] });
  assert.ok(!reply.isError, text(reply));
  assert.equal(again.tables.semesters.length, 1);
  assert.equal(again.tables.user_settings[0].active_semester_id, again.tables.semesters[0].id);
});

test('two calls at once on an empty Akada end in one term with both courses', async () => {
  let raced = false;
  const tables: Tables = {};
  const db = fakeDb(tables, {
    before(write) {
      if (write !== 'user_settings.update' || raced) return;
      raced = true;
      // The other call opened its own term first.
      tables.semesters.push({ id: 'theirs', user_id: ME, label: current.label, start_date: current.start, end_date: current.end, created_at: today });
      tables.courses = [{ id: 'x', user_id: ME, semester_id: 'theirs', code: 'ECON 100', name: 'E', color: '', sort_order: 0 }];
      Object.assign(tables.user_settings[0], { active_semester_id: 'theirs' });
    },
  });
  const reply = await add(db, { courses: [{ code: 'CS 200' }] });
  assert.ok(!reply.isError, text(reply));
  assert.deepEqual(tables.semesters.map((s) => s.id), ['theirs']);
  assert.deepEqual(tables.courses.map((c) => [c.code, c.semester_id]), [['ECON 100', 'theirs'], ['CS 200', 'theirs']]);
});

test('another student’s terms and courses are never read or written', async () => {
  const theirs = onTerm(current.label, current, ['CS 200']);
  for (const rows of Object.values(theirs)) for (const row of rows) row.user_id = 'user-2';
  const db = fakeDb(theirs);
  await add(db, { courses: [{ code: 'CS 200' }] });
  assert.equal(db.tables.courses.filter((c) => c.user_id === ME).length, 1);
  assert.equal(db.tables.user_settings.find((r) => r.user_id === 'user-2')?.active_semester_id, 't1');
});

test('a project without the order column still takes the course', async () => {
  const db = fakeDb(onTerm(current.label, current), { missing: ['sort_order'] });
  const reply = await add(db, { courses: [{ code: 'CS 200' }] });
  assert.ok(!reply.isError, text(reply));
  assert.equal(db.tables.courses.length, 2);
});

test('lengths, counts and dates are checked', async () => {
  const one = { code: 'CS 200' };
  const bad = (input: unknown) => assert.equal(AddCoursesInput.safeParse(input).success, false, JSON.stringify(input));
  bad({ courses: [] });
  bad({ courses: Array.from({ length: 13 }, () => one) });
  bad({ courses: [{ code: 'X'.repeat(19) }] });
  bad({ courses: [{ code: ' - ' }] });
  bad({ courses: [{ ...one, name: 'x'.repeat(91) }] });
  bad({ courses: [{ ...one, credits: 13 }] });
  bad({ courses: [{ ...one, weekly_goal_hours: 41 }] });
  bad({ courses: [one], term: { label: 'T', start: '2027-02-30', end: '2027-05-01' } });

  const refused = async (term: unknown, why: RegExp) => {
    const db = fakeDb({});
    const reply = await add(db, { courses: [one], term });
    assert.match(text(reply), why);
    assert.match(text(reply), /Nothing was added/);
    assert.deepEqual(db.writes, []);
  };
  await refused({ label: 'Semester 2' }, /first day of classes/);
  await refused({ label: 'Semester 2', start: shiftDate(today, 5) }, /both its start and its end/);
  await refused({ label: 'Semester 2', start: shiftDate(today, 50), end: shiftDate(today, 5) }, /before it starts/);
  await refused({ label: 'Semester 2', start: shiftDate(today, -200), end: shiftDate(today, -80) }, /ended on .*Check the year/);
  await refused({ label: 'Semester 2', start: shiftDate(today, 5), end: shiftDate(today, 900) }, /too long/);
});

/* update_course */

// The tools take ids as the database writes them.
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
function withIds(tables: Tables) {
  tables.courses.forEach((course, i) => { course.id = id(i); });
  return tables;
}
const update = async (db: unknown, input: unknown) => (await updateCourseTool(token, UpdateCourseInput.parse(input), db as never)) as Reply;

test('update_course changes what it is given and nothing else', async () => {
  const db = fakeDb(withIds(onTerm(current.label, current)));
  const was = { ...db.tables.courses[0] };
  const reply = await update(db, { course_id: id(0), weekly_goal_hours: 8 });
  assert.deepEqual(db.tables.courses[0], { ...was, weekly_goal_hours: 8 });
  assert.equal(reply.structuredContent?.course.weekly_study_goal_hours, 8);

  await update(db, { course_id: id(0), code: 'math 102', name: 'Calculus II', credits: 4 });
  assert.deepEqual(db.tables.courses[0], { ...was, code: 'MATH 102', name: 'Calculus II', credits: 4, weekly_goal_hours: 8 });
});

test('update_course refuses no change, a code already there, and a course that is not theirs', async () => {
  const db = fakeDb(withIds(onTerm(current.label, current, ['MATH 101', 'CS 200'])));
  assert.match(text(await update(db, { course_id: id(0) })), /Nothing to change/);
  assert.match(text(await update(db, { course_id: id(0), code: 'CS200' })), /already has CS 200 this term/);
  assert.match(text(await update(db, { course_id: id(7), name: 'X' })), /add_courses adds a new one/);
  db.tables.courses[1].semester_id = 'old-term';
  assert.equal((await update(db, { course_id: id(1), name: 'X' })).isError, true);
  db.tables.courses[0].user_id = 'user-2';
  assert.equal((await update(db, { course_id: id(0), name: 'X' })).isError, true);
  assert.deepEqual(db.writes, []);
  // The code a course already has, spaced another way, is not a clash.
  db.tables.courses[0].user_id = ME;
  await update(db, { course_id: id(0), code: 'MATH101' });
  assert.equal(db.tables.courses[0].code, 'MATH101');
});

/* delete_items, for courses */

const drop = async (db: unknown, ...ids: string[]) => (await deleteItemsTool(token, { kind: 'course', ids }, db as never)) as Reply;

test('delete_items takes a course with nothing logged in it, and its tasks', async () => {
  const tables = withIds(onTerm(current.label, current, ['MATH 101', 'CS 200']));
  tables.courses[0].assessments = [{ id: 'a', label: 'Final', weight: 100, score: null, outOf: 100 }];
  tables.tasks = [{ id: 'k1', user_id: ME, course_id: id(0) }, { id: 'k2', user_id: ME, course_id: id(1) }];
  const db = fakeDb(tables);
  const reply = await drop(db, id(0));
  assert.equal(text(reply), JSON.stringify(reply.structuredContent));
  assert.equal(reply.structuredContent?.message, 'Deleted MATH 101 and its 1 task. This cannot be undone.');
  assert.deepEqual(db.tables.courses.map((c) => c.code), ['CS 200']);
  assert.deepEqual(db.tables.tasks.map((t) => t.id), ['k2']);
  // One statement, so there is no halfway.
  assert.deepEqual(db.writes, ['courses.delete']);
});

test('delete_items keeps a course with hours or marks, and says what would go', async () => {
  const tables = withIds(onTerm(current.label, current, ['SS 330']));
  tables.sessions = [3600 * 20, 3600 * 6].map((duration_seconds, i) => ({ id: `s${i}`, user_id: ME, course_id: id(0), duration_seconds }));
  tables.tasks = [{ id: 'k1', user_id: ME, course_id: id(0) }, { id: 'k2', user_id: ME, course_id: id(0) }];
  const db = fakeDb(tables);
  const reply = await drop(db, id(0));
  assert.equal(reply.isError, true);
  assert.equal(
    text(reply),
    'Nothing was deleted. SS 330 still has 26 hours logged in 2 sessions, 2 tasks, and all of it would go with the course. The student can remove it in Akada: Settings, Courses.',
  );

  tables.sessions = [];
  tables.courses[0].assessments = [{ id: 'a', label: 'Quiz 1', weight: 10, score: 0, outOf: 10 }];
  // A zero is a mark.
  assert.match(text(await drop(db, id(0))), /still has 1 mark, 2 tasks/);

  tables.courses[0].assessments = [];
  const now = new Date().toISOString();
  tables.user_settings[0].live_sitting = { id: 'l', course_id: id(0), date: today, phase: 'focus', running: true, written_at: now, started_at: now, focus_seconds: 600, break_seconds: 0, segments: [] };
  const live = await drop(db, id(0));
  assert.match(text(live), /Nothing was deleted\. The timer in Akada is on SS 330/);
  assert.deepEqual(db.writes, []);
  assert.equal(db.tables.courses.length, 1);
});

test('delete_items takes several courses or none of them', async () => {
  const tables = withIds(onTerm(current.label, current, ['MATH 101', 'CS 200', 'SS 330']));
  tables.sessions = [{ id: 's0', user_id: ME, course_id: id(1), duration_seconds: 3600 }];
  const db = fakeDb(tables);
  assert.match(text(await drop(db, id(0), id(1))), /Nothing was deleted\. CS 200 still has/);
  assert.equal(db.tables.courses.length, 3);
  assert.equal((await drop(db, id(0), id(2))).isError, undefined);
  assert.deepEqual(db.tables.courses.map((c) => c.code), ['CS 200']);
});

test('delete_items that fails, or cannot check, leaves everything there', async () => {
  const tables = withIds(onTerm(current.label, current));
  tables.tasks = [{ id: 'k1', user_id: ME, course_id: id(0) }];
  const db = fakeDb(tables, { fail: { 'courses.delete': { code: '57014', message: 'timeout' } } });
  assert.match(text(await drop(db, id(0))), /could not delete that\. Nothing was deleted\./);
  assert.equal(tables.courses.length + tables.tasks.length, 2);
  tables.courses[0].user_id = 'user-2';
  assert.equal((await drop(fakeDb(tables), id(0))).isError, true);
  assert.equal(tables.courses.length, 1);
});

/* find_course */

const find = async (db: unknown, query?: string) => (await findCourseTool(token, { query }, db as never)) as Reply;
const codes = (reply: Reply) => reply.structuredContent?.courses.map((c: Row) => c.code);

test('find_course finds a code however it is spaced', async () => {
  const db = fakeDb(onTerm(current.label, current, ['CS 2001', 'CS 200', 'SS 1012', 'EE-310']));
  assert.deepEqual(codes(await find(db, 'CS2001')), ['CS 2001']);
  assert.deepEqual(codes(await find(db, 'ss1012')), ['SS 1012']);
  assert.deepEqual(codes(await find(db, 'SS-1012')), ['SS 1012']);
  assert.deepEqual(codes(await find(db, 'ee 310')), ['EE-310']);
  // In full, a code is that course and not the longer one it starts.
  assert.deepEqual(codes(await find(db, 'cs200')), ['CS 200']);
  // In part, it is every course it could be.
  assert.deepEqual(codes(await find(db, 'cs20')), ['CS 2001', 'CS 200']);
});

test('find_course searches names, lists all without a query, and says what there is on a miss', async () => {
  const tables = onTerm(current.label, current, ['CS 200', 'ECON 100']);
  tables.courses[0] = { ...tables.courses[0], name: 'Introduction to Programming', sort_order: 5, credits: null };
  const db = fakeDb(tables);
  const named = await find(db, 'intro');
  assert.deepEqual(codes(named), ['CS 200']);
  // Credits nobody gave are not passed off as four.
  assert.equal(named.structuredContent?.courses[0].credits, null);
  assert.deepEqual(codes(await find(db)), ['ECON 100', 'CS 200']);
  const miss = await find(db, 'BIO 101');
  assert.equal(miss.structuredContent?.message, 'Nothing matches "BIO 101". The student has: ECON 100 ECON 100; CS 200 Introduction to Programming. add_courses adds a new one.');
  // Punctuation alone is not a match for everything.
  assert.deepEqual(codes(await find(db, '-')), []);
});

test('find_course says when there is no term, or nothing in it', async () => {
  assert.match((await find(fakeDb({}))).structuredContent?.message, /no term in Akada yet/);
  assert.match((await find(fakeDb(onTerm(current.label, current, [])))).structuredContent?.message, /No courses in Akada yet\. Add them with add_courses/);
});
