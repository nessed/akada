import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SWRConfig } from 'swr';

process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:1';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= 'test';

type Cached = { data?: unknown; error?: unknown; isLoading: boolean; isValidating: boolean };

/** Renders `read` against a cache already holding what earlier reads left. */
async function withCache<T>(cached: Record<string, Cached>, read: (hooks: typeof import('./data-hooks')) => T): Promise<T> {
  const hooks = await import('./data-hooks');
  let seen: T | undefined;
  function Probe() {
    seen = read(hooks);
    return null;
  }
  const provider = () => new Map(Object.entries(cached));
  renderToStaticMarkup(createElement(SWRConfig, { value: { provider } }, createElement(Probe)));
  return seen as T;
}

const failed = (message: string): Cached => ({ error: new Error(message), isLoading: false, isValidating: false });

test('a read that failed is not an empty list', async () => {
  const { courses, isLoading } = await withCache({ courses: failed('Not authenticated') }, (h) => h.useCourses());
  assert.equal(courses.length, 0);
  assert.equal(isLoading, true);
});

test('an account with no courses is read as having none', async () => {
  const { isLoading } = await withCache(
    { courses: { data: [], isLoading: false, isValidating: false } },
    (h) => h.useCourses(),
  );
  assert.equal(isLoading, false);
});

test('a failed read says so, unless there is an older answer to show', async () => {
  assert.equal(await withCache({ tasks: failed('offline') }, (h) => h.usePlannerFailed()), true);
  assert.equal(await withCache({}, (h) => h.usePlannerFailed()), false);
  assert.equal(
    await withCache({ tasks: { ...failed('offline'), data: [] } }, (h) => h.usePlannerFailed()),
    false,
  );
});

test('only a missing sign-in counts as signed out', async () => {
  const { isSignedOut } = await import('./data-hooks');
  assert.equal(isSignedOut(new Error('Not authenticated')), true);
  assert.equal(isSignedOut(new Error('Failed to fetch')), false);
  assert.equal(isSignedOut(undefined), false);
});
