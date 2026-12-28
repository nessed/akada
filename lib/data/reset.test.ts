import assert from 'node:assert/strict';
import { test } from 'node:test';

/** A database that deletes, except for the tables given an error. */
async function adapter(errors: Record<string, { code: string; message: string }>) {
  process.env.NEXT_PUBLIC_SUPABASE_URL ||= 'http://127.0.0.1:9';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= 'test';
  const { SupabaseAdapter } = await import('./supabase-adapter');
  const made = new SupabaseAdapter() as unknown as Record<string, unknown>;
  const cleared: string[] = [];
  made.userId = async () => 'u';
  made.supabase = {
    from: (table: string) => ({
      delete: () => ({
        eq: async () => {
          if (!errors[table]) cleared.push(table);
          return { error: errors[table] ?? null };
        },
      }),
    }),
  };
  return { cleared, reset: () => (made as unknown as { resetAll(): Promise<void> }).resetAll() };
}

test('a reset that loses the connection says so and can be run again', async () => {
  const { reset, cleared } = await adapter({ tasks: { code: '', message: 'Failed to fetch' } });
  await assert.rejects(reset(), { message: 'Failed to fetch' });
  assert.equal(cleared.includes('user_settings'), false);
});

test('a project without the newer tables still resets', async () => {
  const { reset, cleared } = await adapter({ weak_points: { code: 'PGRST205', message: 'no table' } });
  await reset();
  assert.deepEqual(cleared.slice(-3), ['courses', 'semesters', 'user_settings']);
});
