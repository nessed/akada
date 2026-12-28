import assert from 'node:assert/strict';
import { test } from 'node:test';

type Answer = { data: unknown; error: { code: string; message: string } | null };

/** The adapter over a deleted_items that answers reads with `answer`. */
async function adapter(answer: Answer) {
  process.env.NEXT_PUBLIC_SUPABASE_URL ||= 'http://127.0.0.1:9';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= 'test';
  const { SupabaseAdapter } = await import('./supabase-adapter');
  const made = new SupabaseAdapter() as unknown as Record<string, unknown>;
  const asked: string[] = [];
  made.userId = async () => 'u';
  const chain = (kind: string) => {
    const builder = {
      eq: () => builder,
      gt: () => builder,
      lte: () => builder,
      order: () => builder,
      then: (resolve: (value: Answer) => unknown) => {
        asked.push(kind);
        return Promise.resolve(answer).then(resolve);
      },
    };
    return builder;
  };
  made.supabase = { from: () => ({ select: () => chain('read'), delete: () => chain('clear') }) };
  return { asked, read: () => (made as unknown as { getDeletedItems(): Promise<unknown[]> }).getDeletedItems() };
}

test('the list reads what is there, and clears what is past its time', async () => {
  const row = { id: 'd1', kind: 'note', title: 'Sen', course_code: 'ECON 100', deleted_at: '2026-12-20T10:00:00Z' };
  const { read, asked } = await adapter({ data: [row, { ...row, id: 'd2', kind: 'something newer' }], error: null });
  assert.deepEqual(await read(), [{ id: 'd1', kind: 'note', title: 'Sen', courseCode: 'ECON 100', deletedAt: '2026-12-20T10:00:00Z' }]);
  assert.deepEqual(asked.sort(), ['clear', 'read']);
});

test('a project without the table has nothing in the list, and says nothing about it', async () => {
  const said = console.error;
  const logged: unknown[] = [];
  console.error = (...args: unknown[]) => logged.push(args);
  try {
    const { read } = await adapter({ data: null, error: { code: 'PGRST205', message: 'no table' } });
    assert.deepEqual(await read(), []);
    assert.deepEqual(logged, []);
  } finally {
    console.error = said;
  }
});

test('any other failure is a failure, not an empty list', async () => {
  const { read } = await adapter({ data: null, error: { code: '57014', message: 'timeout' } });
  await assert.rejects(read(), { code: '57014' });
});
