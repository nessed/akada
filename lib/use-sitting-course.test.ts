import assert from 'node:assert/strict';
import test from 'node:test';

process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:1';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= 'test';

const terms: Record<string, { id: string }[]> = { spring: [{ id: 'new' }], fall: [{ id: 'old' }] };
const from = {
  getSemesters: async () => Object.keys(terms).map((id) => ({ id })) as never,
  getCoursesForSemester: async (id: string) => terms[id] as never,
};

test('a course from the last term is found, and only a deleted one is not', async () => {
  const { findCourseInAnyTerm } = await import('./use-sitting-course');
  assert.equal((await findCourseInAnyTerm('old', from))?.id, 'old');
  assert.equal((await findCourseInAnyTerm('new', from))?.id, 'new');
  assert.equal(await findCourseInAnyTerm('deleted', from), null);
});

test('a term that could not be read does not make the course look deleted', async () => {
  const { findCourseInAnyTerm } = await import('./use-sitting-course');
  const offline = {
    ...from,
    getCoursesForSemester: async (id: string) => {
      if (id === 'fall') throw new Error('offline');
      return terms[id] as never;
    },
  };
  await assert.rejects(findCourseInAnyTerm('old', offline), /offline/);
});
