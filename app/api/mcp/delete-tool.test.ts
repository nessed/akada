import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COURSE_GONE, NOT_KEPT, restoreDeleted } from '@/lib/data/restore-deleted';
import { DeleteItemsInput, deleteItemsTool } from './delete-tool';

type Row = Record<string, unknown>;
type Tables = Record<string, Row[]>;
type Failure = { code: string; message: string };
type Reply = { isError?: boolean; content: { text: string }[]; structuredContent?: Record<string, any> };

const ME = 'user-1';
const token = { userId: ME, supabaseAccessToken: 'x' } as never;
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** What the database unlinks, or drops, when a row goes (supabase/schema.sql). */
const UNLINKED: [string, string, string][] = [
  ['tasks', 'sessions', 'task_id'],
  ['tasks', 'notes', 'task_id'],
  ['tasks', 'quizzes', 'task_id'],
  ['tasks', 'weak_points', 'task_id'],
  ['notes', 'quizzes', 'note_id'],
  ['quizzes', 'weak_points', 'quiz_id'],
];

/**
 * Enough of the database for a delete and its undoing: filters, the primary
 * key, and what a delete does to the rows around it. A table that is not in
 * `tables` is one the project does not have. `fail` refuses one kind of write
 * on one table. `writes` is the order things were written in.
 */
function fakeDb(tables: Tables, fail: Record<string, Failure> = {}) {
  const writes: string[] = [];
  const from = (table: string) => {
    const filters: ((row: Row) => boolean)[] = [];
    let kind = 'select';
    let run = (): Row[] => tables[table].filter((row) => filters.every((f) => f(row)));
    const matching = run;
    const settled = (): { data: Row[] | null; error: Failure | null } => {
      if (!tables[table]) return { data: null, error: { code: 'PGRST205', message: `no ${table}` } };
      const refused = fail[`${table}.${kind}`];
      if (refused) return { data: null, error: refused };
      try {
        const data = run().map((row) => ({ ...row }));
        if (kind !== 'select') writes.push(`${table}.${kind}`);
        return { data, error: null };
      } catch (error) {
        return { data: null, error: error as Failure };
      }
    };
    const put = (rows: Row[], keys: string[], clash: 'refuse' | 'ignore' | 'replace') => {
      const same = (a: Row, b: Row) => keys.every((key) => a[key] === b[key]);
      if (clash === 'refuse' && rows.some((row) => tables[table].some((held) => same(held, row)))) throw { code: '23505', message: 'duplicate' };
      for (const row of rows) {
        const held = tables[table].find((one) => same(one, row));
        if (!held) tables[table].push({ id: `${table}-${tables[table].length + 1}`, ...row });
        else if (clash === 'replace') Object.assign(held, row);
      }
      return rows;
    };
    const builder = {
      select: () => builder,
      eq: (column: string, value: unknown) => (filters.push((row) => row[column] === value), builder),
      is: (column: string, value: unknown) => (filters.push((row) => (row[column] ?? null) === value), builder),
      in: (column: string, values: unknown[]) => (filters.push((row) => values.includes(row[column])), builder),
      insert: (row: Row) => ((kind = 'insert'), (run = () => put([row], ['id'], 'refuse')), builder),
      upsert: (rows: Row[], options: { onConflict: string; ignoreDuplicates?: boolean }) => (
        (kind = 'upsert'), (run = () => put(rows, options.onConflict.split(','), options.ignoreDuplicates ? 'ignore' : 'replace')), builder
      ),
      update: (patch: Row) => ((kind = 'update'), (run = () => matching().map((row) => Object.assign(row, patch))), builder),
      delete: () => (
        (kind = 'delete'),
        (run = () => {
          const gone = matching();
          const ids = gone.map((row) => row.id);
          tables[table] = tables[table].filter((row) => !gone.includes(row));
          for (const [to, holder, column] of UNLINKED) {
            if (to === table) for (const row of tables[holder] ?? []) if (ids.includes(row[column])) row[column] = null;
          }
          if (table === 'sessions') tables.session_segments = tables.session_segments.filter((row) => !ids.includes(row.session_id));
          return gone;
        }),
        builder
      ),
      maybeSingle: async () => { const { data, error } = settled(); return { data: data?.[0] ?? null, error }; },
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(settled()).then(resolve),
    };
    return builder;
  };
  return { from, writes, tables };
}

const [TASK, OLD_TASK, SESSION, NOTE, QUIZ, WEAK] = [1, 2, 3, 4, 5, 6].map(id);

function board(): Tables {
  const mine = (row: Row): Row => ({ user_id: ME, ...row });
  return {
    user_settings: [mine({ active_semester_id: 'sem-1' })],
    courses: [mine({ id: 'c1', semester_id: 'sem-1', code: 'ECON 100' }), mine({ id: 'c0', semester_id: 'sem-0', code: 'OLD 1' })],
    tasks: [
      mine({ id: TASK, semester_id: 'sem-1', course_id: 'c1', title: 'Read Sen ch. 1', completed: false, sort_order: 4, subtasks: [{ id: 's', title: 'Notes', completed: true }] }),
      mine({ id: OLD_TASK, semester_id: 'sem-0', course_id: 'c0', title: 'Old essay', completed: false }),
    ],
    sessions: [
      mine({ id: SESSION, semester_id: 'sem-1', course_id: 'c1', task_id: TASK, date: '2026-12-20', duration_seconds: 2700, note: 'supply curves' }),
      mine({ id: id(7), semester_id: 'sem-1', course_id: 'c1', task_id: TASK, date: '2026-12-21', duration_seconds: 600, note: '' }),
    ],
    session_segments: [
      mine({ id: 'seg-1', session_id: SESSION, ordinal: 1, kind: 'focus', seconds: 2700 }),
      mine({ id: 'seg-2', session_id: id(7), ordinal: 1, kind: 'focus', seconds: 600 }),
    ],
    notes: [mine({ id: NOTE, course_id: 'c1', task_id: TASK, title: 'Sen', markdown: '# Sen', checks: { 0: 'got' } })],
    quizzes: [mine({ id: QUIZ, course_id: 'c1', task_id: null, note_id: NOTE, title: 'Ch. 1 quiz', questions: [], attempts: [] })],
    weak_points: [mine({ id: WEAK, course_id: 'c1', task_id: null, quiz_id: QUIZ, summary: 'Mixes up slope and shift', status: 'open' })],
    deleted_items: [],
  };
}

const remove = async (db: unknown, kind: string, ...ids: string[]) =>
  (await deleteItemsTool(token, DeleteItemsInput.parse({ kind, ids }), db as never)) as Reply;
const restore = (db: unknown, itemId: unknown) => restoreDeleted(db as never, ME, String(itemId));

const KINDS = [
  ['task', 'tasks', TASK, 'Read Sen ch. 1'],
  ['study_session', 'sessions', SESSION, '45 min on 2026-12-20: supply curves'],
  ['note', 'notes', NOTE, 'Sen'],
  ['quiz', 'quizzes', QUIZ, 'Ch. 1 quiz'],
  ['weak_point', 'weak_points', WEAK, 'Mixes up slope and shift'],
] as const;

for (const [kind, table, item, title] of KINDS) {
  test(`a deleted ${kind} is copied first, and comes back as it was`, async () => {
    const before = board();
    const db = fakeDb(board());
    const reply = await remove(db, kind, item);
    assert.equal(reply.isError, undefined, reply.content[0].text);
    assert.equal(reply.structuredContent?.restorable, true);
    assert.match(reply.structuredContent?.message, /can restore it for 30 days in Akada: Settings, Claude\.$/);
    assert.deepEqual(db.writes, ['deleted_items.upsert', `${table}.delete`]);
    assert.ok(!db.tables[table].some((row) => row.id === item));
    const [copy] = db.tables.deleted_items;
    assert.deepEqual([copy.title, copy.course_code, copy.kind, copy.item_id], [title, 'ECON 100', kind, item]);

    await restore(db, copy.id);
    const byId = (rows: Row[]) => [...rows].sort((a, b) => String(a.id).localeCompare(String(b.id)));
    // The database fills the semester back in from the course.
    for (const row of db.tables[table]) if (row.id === item && 'semester_id' in before[table][0]) row.semester_id = 'sem-1';
    for (const name of Object.keys(before)) {
      if (name !== 'deleted_items') assert.deepEqual(byId(db.tables[name]), byId(before[name]), name);
    }
    assert.equal(db.tables.deleted_items.length, 0);

    // Pressed twice, the second finds nothing to do and makes no second copy.
    await assert.rejects(restore(db, copy.id), { message: NOT_KEPT });
    assert.equal(db.tables[table].length, before[table].length);
  });
}

test('a copy that cannot be saved stops the delete', async () => {
  const db = fakeDb(board(), { 'deleted_items.upsert': { code: '42501', message: 'denied' } });
  const reply = await remove(db, 'note', NOTE);
  assert.equal(reply.isError, true);
  assert.match(reply.content[0].text, /could not keep a copy.*Nothing was deleted\./);
  assert.deepEqual(db.writes, []);
  assert.equal(db.tables.notes.length, 1);
});

test('a project without the table deletes as before, and says it is permanent', async () => {
  const tables = board();
  delete tables.deleted_items;
  const db = fakeDb(tables);
  const reply = await remove(db, 'quiz', QUIZ);
  assert.equal(reply.structuredContent?.restorable, false);
  assert.equal(reply.structuredContent?.message, 'Deleted 1 quiz. This is permanent.');
  assert.equal(tables.quizzes.length, 0);
});

test('a delete that fails leaves nothing to restore', async () => {
  const db = fakeDb(board(), { 'tasks.delete': { code: '57014', message: 'timeout' } });
  const reply = await remove(db, 'task', TASK);
  assert.match(reply.content[0].text, /could not delete those tasks\. Nothing was deleted\./);
  assert.equal(db.tables.tasks.length, 2);
  assert.equal(db.tables.deleted_items.length, 0);
});

test('one id that is not theirs, or not this semester’s, and nothing goes', async () => {
  const tables = board();
  tables.notes.push({ id: id(9), user_id: 'user-2', course_id: null, title: 'Theirs' });
  const db = fakeDb(tables);
  for (const [kind, ...ids] of [['task', TASK, OLD_TASK], ['task', TASK, SESSION], ['note', NOTE, id(9)], ['study_session', TASK]]) {
    const reply = await remove(db, kind, ...ids);
    assert.equal(reply.isError, true, kind);
    assert.match(reply.content[0].text, /^Nothing was deleted/);
    assert.ok(reply.content[0].text.includes(ids[ids.length - 1]));
  }
  assert.deepEqual(db.writes, []);
});

test('deleting the same thing again after a restore keeps one copy, dated now', async () => {
  const db = fakeDb(board());
  await remove(db, 'task', TASK, TASK);
  await restore(db, db.tables.deleted_items[0].id);
  await remove(db, 'task', TASK);
  assert.equal(db.tables.deleted_items.length, 1);
});

test('a restore cut off half way is finished by the next one', async () => {
  const tables = board();
  const db = fakeDb(tables);
  await remove(db, 'study_session', SESSION);
  const copy = db.tables.deleted_items[0];
  const failing = fakeDb(tables, { 'session_segments.upsert': { code: '57014', message: 'timeout' } });
  await assert.rejects(restore(failing, copy.id));
  assert.equal(tables.sessions.length, 2);
  await restore(fakeDb(tables), copy.id);
  assert.equal(tables.sessions.length, 2);
  assert.equal(tables.session_segments.length, 2);
  assert.equal(tables.deleted_items.length, 0);
});

test('something whose course is gone says so, and a note comes back without it', async () => {
  const db = fakeDb(board());
  await remove(db, 'task', TASK);
  await remove(db, 'note', NOTE);
  const [task, note] = db.tables.deleted_items.map((row) => row.id);
  db.tables.courses = db.tables.courses.filter((row) => row.id !== 'c1');
  await assert.rejects(restore(db, task), { message: COURSE_GONE });
  assert.equal(db.tables.tasks.length, 1);
  assert.equal(db.tables.deleted_items.length, 2, 'still in the list, in case the course is added again');

  await restore(db, note);
  assert.deepEqual([db.tables.notes[0].course_id, db.tables.notes[0].task_id], [null, null]);
});

test('a copy past its 30 days, or someone else’s, is not restored', async () => {
  const db = fakeDb(board());
  await remove(db, 'note', NOTE);
  const [copy] = db.tables.deleted_items;
  await assert.rejects(restoreDeleted(db as never, 'user-2', String(copy.id)), { message: NOT_KEPT });
  copy.deleted_at = new Date(Date.now() - 31 * 86_400_000).toISOString();
  await assert.rejects(restore(db, copy.id), { message: NOT_KEPT });
  assert.equal(db.tables.notes.length, 0);
});
