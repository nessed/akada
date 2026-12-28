import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { StudyNotes } from './types';

type Row = Record<string, unknown>;

/** A notes table that records what each read asked for. */
function fake(rows: Row[], tooOld = false) {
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

async function adapterWith(client: unknown) {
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
  const f = fake(rows);
  const adapter = await adapterWith(f.client);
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
  const f = fake([note('a', 'first', '2026-09-01T00:00:00Z')], true);
  const adapter = await adapterWith(f.client);
  await adapter.getNotes();
  assert.equal((await adapter.getNotes()).notes[0].markdown, 'first');
  assert.equal(f.reads.at(-1)?.columns, '*');
});
