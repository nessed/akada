import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Session, StudyNotes } from './types';

type Row = Record<string, unknown>;

// A PostgREST double for one insert, which refuses a column the project
// does not have the way PostgREST's schema cache does (PGRST204).
function fake(columns: string[], refuseScores = false) {
  const inserts: Row[] = [];
  return {
    inserts,
    client: {
      auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
      from() {
        let values: Row = {};
        const b = {
          insert(v: Row) {
            values = v;
            inserts.push(v);
            return b;
          },
          select() {
            return b;
          },
          single() {
            const unknown = Object.keys(values).find((key) => !columns.includes(key));
            if (unknown) {
              return Promise.resolve({ data: null, error: { code: 'PGRST204', message: `Could not find the '${unknown}' column of 'sessions'` } });
            }
            // A check constraint that disagrees with the app about a score,
            // say one written by an older schema.sql.
            if (refuseScores && 'score' in values) {
              return Promise.resolve({ data: null, error: { code: '23514', message: 'violates check constraint "sessions_score_range"' } });
            }
            return Promise.resolve({ data: { id: 's1', created_at: '2026-09-22T20:00:00Z', ...values }, error: null });
          },
        };
        return b;
      },
    },
  };
}

async function adapterWith(client: unknown) {
  // The adapter makes its own client on construction, which only needs the
  // two settings to exist; every call it makes here goes to the double.
  process.env.NEXT_PUBLIC_SUPABASE_URL ||= 'http://127.0.0.1:9';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= 'test';
  const { SupabaseAdapter } = await import('./supabase-adapter');
  const adapter = new SupabaseAdapter() as unknown as Record<string, unknown>;
  adapter.supabase = client;
  adapter.userId = async () => 'u';
  return adapter as unknown as { addSession(input: Omit<Session, 'id' | 'createdAt'>): Promise<Session> };
}

const BASE = ['user_id', 'course_id', 'task_id', 'date', 'duration_seconds', 'note', 'break_seconds'];
const sitting = (patch: Partial<Session> = {}): Omit<Session, 'id' | 'createdAt'> => ({
  courseId: 'pol',
  taskId: null,
  date: '2026-09-22',
  durationSeconds: 2700,
  note: 'Machiavelli closed book',
  ...patch,
});

test('a practice score is written and read back with its sitting', async () => {
  const f = fake([...BASE, 'score', 'score_out_of']);
  const saved = await (await adapterWith(f.client)).addSession(sitting({ score: 4.5, scoreOutOf: 8 }));
  assert.equal(f.inserts.length, 1);
  assert.equal(f.inserts[0].score, 4.5);
  assert.deepEqual([saved.score, saved.scoreOutOf], [4.5, 8]);
});

test('a database without the columns still gets the sitting, without its score', async () => {
  const f = fake(BASE);
  const saved = await (await adapterWith(f.client)).addSession(sitting({ score: 4.5, scoreOutOf: 8 }));
  assert.equal(f.inserts.length, 2, 'tried with the score, then without');
  assert.equal('score' in f.inserts[1], false);
  assert.equal(saved.durationSeconds, 2700);
  assert.equal(saved.score, undefined);
});

test('a sitting without a score never names the columns', async () => {
  const f = fake(BASE);
  await (await adapterWith(f.client)).addSession(sitting({ score: 9, scoreOutOf: 8 }));
  assert.equal(f.inserts.length, 1, 'a score that does not add up is no score, so one plain insert');
  assert.equal('score' in f.inserts[0], false);
});

test('a score the database check refuses costs the score, not the sitting', async () => {
  const f = fake([...BASE, 'score', 'score_out_of'], true);
  const saved = await (await adapterWith(f.client)).addSession(sitting({ score: 4.5, scoreOutOf: 8 }));
  assert.equal(f.inserts.length, 2);
  assert.equal(saved.durationSeconds, 2700);
  assert.equal(saved.score, undefined);
});

test('a chain already read is not asked for again', async () => {
  const sessionRows = [
    { id: 's1', course_id: 'pol', task_id: null, date: '2026-09-01', duration_seconds: 600, note: '', created_at: '2026-09-01T10:00:00Z' },
  ];
  const segments = [
    { id: 'g1', session_id: 's1', kind: 'focus', ordinal: 0, started_at: '2026-09-01T09:50:00Z', seconds: 600, target_seconds: null, note: '' },
  ];
  const windows: string[] = [];
  const client = {
    auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
    from(table: string) {
      let from = '';
      const b: Record<string, unknown> = {
        then(done: (value: unknown) => void) {
          if (table === 'session_segments') windows.push(from);
          const data = table === 'sessions' ? sessionRows : segments.filter((s) => s.started_at >= from);
          done({ data, count: data.length, error: null });
        },
      };
      for (const name of ['select', 'eq', 'order', 'range']) b[name] = () => b;
      b.gte = (_column: string, value: string) => {
        from = value;
        return b;
      };
      return b;
    },
  };
  const adapter = (await adapterWith(client)) as unknown as {
    activeSemesterId(): Promise<string>;
    getSessions(): Promise<Session[]>;
  };
  adapter.activeSemesterId = async () => 'term';
  assert.equal((await adapter.getSessions())[0].segments?.length, 1);
  assert.equal((await adapter.getSessions())[0].segments?.length, 1);
  assert.equal(windows.length, 1);

  // A sitting logged since is asked about from its own date, not the term's.
  sessionRows.unshift({ id: 's2', course_id: 'pol', task_id: null, date: '2026-09-20', duration_seconds: 300, note: '', created_at: '2026-09-20T10:00:00Z' });
  segments.push({ id: 'g2', session_id: 's2', kind: 'focus', ordinal: 0, started_at: '2026-09-20T09:55:00Z', seconds: 300, target_seconds: null, note: '' });
  const both = await adapter.getSessions();
  assert.deepEqual(both.map((s) => s.segments?.length), [1, 1]);
  assert.equal(windows[1], '2026-09-18T00:00:00.000Z');
});

/** A notes table that records what each read asked for. */
function fakeNotes(rows: Row[], tooOld = false) {
  const reads: { columns: string; ids?: string[] }[] = [];
  return {
    reads,
    client: {
      auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
      from() {
        const read: { columns: string; ids?: string[] } = { columns: '' };
        const b = {
          select(columns: string) {
            read.columns = columns;
            return b;
          },
          eq: () => b,
          order: () => b,
          in(_column: string, ids: string[]) {
            read.ids = ids;
            return b;
          },
          then(done: (value: unknown) => void) {
            reads.push(read);
            if (tooOld && read.columns.includes('task_id')) {
              return done({ data: null, error: { code: '42703', message: 'column does not exist' } });
            }
            const picked = rows.filter((r) => !read.ids || read.ids.includes(r.id as string));
            const data = picked.map((r) =>
              read.columns === '*' ? { ...r } : Object.fromEntries(read.columns.split(', ').map((c) => [c, r[c]])),
            );
            done({ data, error: null });
          },
        };
        return b;
      },
    },
  };
}

async function noteAdapter(client: unknown) {
  process.env.NEXT_PUBLIC_SUPABASE_URL ||= 'http://127.0.0.1:9';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= 'test';
  const { SupabaseAdapter } = await import('./supabase-adapter');
  const adapter = new SupabaseAdapter() as unknown as Record<string, unknown>;
  adapter.supabase = client;
  adapter.userId = async () => 'u';
  return adapter as unknown as { getNotes(): Promise<StudyNotes> };
}

const note = (id: string, markdown: string, at: string): Row => ({
  id,
  course_id: null,
  title: id,
  markdown,
  checks: {},
  source: 'app',
  task_id: null,
  reads: [],
  created_at: at,
  updated_at: at,
});

test('a note is fetched whole once, then only when it changes', async () => {
  const rows = [note('a', 'first', '2026-09-01T00:00:00Z'), note('b', 'second', '2026-09-02T00:00:00Z')];
  const f = fakeNotes(rows);
  const adapter = await noteAdapter(f.client);
  await adapter.getNotes();
  rows[0].title = 'renamed';
  const again = await adapter.getNotes();
  assert.equal(f.reads.length, 2);
  assert.equal(f.reads[1].columns.includes('markdown'), false);
  assert.deepEqual(again.notes.map((n) => [n.title, n.markdown]), [['renamed', 'first'], ['b', 'second']]);

  rows[1].markdown = 'rewritten';
  rows[1].updated_at = '2026-09-03T00:00:00Z';
  rows.push(note('c', 'third', '2026-09-03T00:00:00Z'));
  rows.shift();
  const after = await adapter.getNotes();
  assert.deepEqual(f.reads[3].ids, ['b', 'c']);
  assert.deepEqual(after.notes.map((n) => n.markdown), ['rewritten', 'third']);
});

test('a database without a named column is read whole, as before', async () => {
  const f = fakeNotes([note('a', 'first', '2026-09-01T00:00:00Z')], true);
  const adapter = await noteAdapter(f.client);
  await adapter.getNotes();
  assert.equal((await adapter.getNotes()).notes[0].markdown, 'first');
  assert.equal(f.reads.at(-1)?.columns, '*');
});

test('a session another device logged first is not reported as saved', async () => {
  const there = { id: 's0', created_at: '2026-09-22T20:00:00Z', course_id: 'pol', task_id: null, date: '2026-09-22', duration_seconds: 6600, note: 'on the phone' };
  // The unique index on sitting_id refuses the insert; the row can be read.
  const b: Record<string, unknown> = {
    single: async () => ({ data: null, error: { code: '23505', message: 'duplicate key' } }),
    maybeSingle: async () => ({ data: there, error: null }),
  };
  for (const step of ['insert', 'select', 'eq']) b[step] = () => b;
  const adapter = await adapterWith({ from: () => b });
  const { AlreadyLoggedError } = await import('./already-logged');

  await assert.rejects(
    adapter.addSession(sitting({ sittingId: 'x', durationSeconds: 9000, note: 'on the laptop' })),
    (error) => error instanceof AlreadyLoggedError && error.session.id === 's0' && error.session.durationSeconds === 6600,
  );
  // The same save arriving twice is only a retry.
  const again = await adapter.addSession(sitting({ sittingId: 'x', durationSeconds: 6600, note: 'on the phone' }));
  assert.equal(again.id, 's0');
});
