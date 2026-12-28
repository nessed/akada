import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Course, NewSemesterInput, Semester } from './data';

process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:1';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= 'test';

const TERM = { label: 'Spring 2027', startDate: '2027-01-11', endDate: '2027-05-14' };
const course = (code: string) => ({ code, name: code, color: '#abc', weeklyGoalHours: 8 }) as Course;

/** A planner that loses the connection on the nth course written. */
async function planner(failOn: number) {
  const { db } = await import('./data');
  const terms: Semester[] = [];
  const saved: Course[] = [];
  let tries = 0;
  Object.assign(db, {
    getSemesters: async () => terms,
    getCourses: async () => [...saved],
    createSemester: async (input: NewSemesterInput) => {
      for (const t of terms) t.isActive = false;
      const made = { ...input, id: `t${terms.length}`, createdAt: '', isActive: true } as Semester;
      terms.push(made);
      saved.length = 0;
      return made;
    },
    addCourse: async (input: Course) => {
      tries += 1;
      if (tries === failOn) throw new Error('offline');
      if (saved.some((c) => c.code === input.code)) throw new Error(`You already have a course with the code ${input.code}`);
      const made = { ...input, id: input.code };
      saved.push(made);
      return made;
    },
  });
  return { terms, saved };
}

test('setup that stops half way is finished by a second try, not started again', async () => {
  const { terms, saved } = await planner(3);
  const { writeTermAndCourses } = await import('./setup-write');
  const list = ['ECON 100', 'CS 200', 'MATH 120'].map(course);
  await assert.rejects(writeTermAndCourses(TERM, list), /offline/);
  await writeTermAndCourses(TERM, list);
  assert.equal(terms.length, 1);
  assert.deepEqual(saved.map((c) => c.code), ['ECON 100', 'CS 200', 'MATH 120']);
});

test("a new term's courses can be tried again without being refused as duplicates", async () => {
  const { terms, saved } = await planner(2);
  const { writeTermAndCourses } = await import('./setup-write');
  const list = ['ECON 100', 'CS 200'].map(course);
  await assert.rejects(writeTermAndCourses(null, list), /offline/);
  await writeTermAndCourses(null, list);
  assert.equal(terms.length, 0);
  assert.deepEqual(saved.map((c) => c.code), ['ECON 100', 'CS 200']);
});
