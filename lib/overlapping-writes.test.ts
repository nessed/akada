// Several writes to one list at once, sent through the real SWR cache with
// only the database stood in for.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mutate } from 'swr';
import { SWRGlobalState, cache } from 'swr/_internal';
import type { DataProvider, Course, Session, StudyNotes, Quizzes, Task } from './data';

process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:1';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= 'test';

const task = (id: string, more: Partial<Task> = {}) =>
  ({ id, courseId: 'c', title: id, completed: false, completedAt: null, createdAt: '2026-10-01T08:00:00Z', dueDate: null, ...more }) as Task;

const seed = (key: string, data: unknown) => mutate(key, data, { revalidate: false });
const held = <T>(key: string) => cache.get(key)?.data as T;

/** A write that lands, or fails, when the test says so. */
function door<T = void>() {
  let open!: (value: T) => void;
  let refuse!: (error: Error) => void;
  const wait = new Promise<T>((resolve, reject) => {
    open = resolve;
    refuse = reject;
  });
  return { wait, open, refuse };
}

async function setUp(stubs: Partial<Record<keyof DataProvider, (...args: never[]) => unknown>>) {
  const { db } = await import('./data');
  Object.assign(db, stubs);
  return import('./data-hooks');
}

/** Counts the times SWR asks the screen showing `key` to read it again. */
function mounted(key: string) {
  const [revalidators] = SWRGlobalState.get(cache)!;
  const asked = { times: 0 };
  revalidators[key] = [async () => void (asked.times += 1)] as never;
  return asked;
}

test('three ticks at once all stay ticked, and only the one that failed comes back', async () => {
  const doors = { a: door(), b: door(), c: door(), d: door() };
  const hooks = await setUp({ updateTask: (id: string) => doors[id as 'a'].wait });
  const tasks = ['a', 'b', 'c', 'd'].map((id) => task(id));
  await seed('tasks', tasks);
  const again = mounted('tasks');
  const ticked = () => held<Task[]>('tasks').map((t) => t.completed);

  const writes = tasks.map((t) => hooks.toggleTaskOptimistic(t));
  const settled = Promise.allSettled(writes);
  assert.deepEqual(ticked(), [true, true, true, true]);

  doors.c.open();
  await writes[2];
  doors.b.refuse(new Error('offline'));
  await assert.rejects(writes[1], /offline/);
  assert.deepEqual(ticked(), [true, false, true, true]);
  assert.equal(again.times, 0, 'the list is not read again while writes are out');

  doors.a.open();
  doors.d.open();
  await settled;
  assert.deepEqual(ticked(), [true, false, true, true]);
  assert.equal(held<Task[]>('tasks')[1].completedAt, null);
  assert.equal(again.times, 1, 'read once, when the last write is done');
});

test('writes that all land with no read under way are not read back', async () => {
  const hooks = await setUp({ updateTask: async () => undefined });
  await seed('tasks', [task('a'), task('b')]);
  const again = mounted('tasks');
  await Promise.all([hooks.updateTaskOptimistic('a', { dueDate: '2026-10-02' }), hooks.updateTaskOptimistic('b', { dueDate: '2026-10-03' })]);
  assert.deepEqual(held<Task[]>('tasks').map((t) => t.dueDate), ['2026-10-02', '2026-10-03']);
  assert.equal(again.times, 0);
});

test('a failed change takes back only what it set on the row', async () => {
  const first = door();
  const hooks = await setUp({ updateTask: (_id: string, patch: Partial<Task>) => (patch.title ? first.wait : Promise.resolve()) });
  await seed('tasks', [task('a')]);
  const renamed = hooks.updateTaskOptimistic('a', { title: 'New name', dueDate: '2026-10-02' });
  await hooks.updateTaskOptimistic('a', { dueDate: '2026-10-09' });
  first.refuse(new Error('offline'));
  await assert.rejects(renamed);
  assert.equal(held<Task[]>('tasks')[0].title, 'a');
  assert.equal(held<Task[]>('tasks')[0].dueDate, '2026-10-09');
});

test('a task still being added survives a tick on another', async () => {
  const adding = door<Task>();
  const hooks = await setUp({ addTask: () => adding.wait, updateTask: async () => undefined });
  await seed('tasks', [task('a')]);
  const added = hooks.addTaskOptimistic({ courseId: 'c', title: 'New', dueDate: null } as never);
  await hooks.toggleTaskOptimistic(held<Task[]>('tasks')[0]);
  assert.deepEqual(held<Task[]>('tasks').map((t) => [t.title, t.completed]), [['a', true], ['New', false]]);
  adding.open(task('n', { title: 'New' }));
  assert.equal((await added).id, 'n');
  assert.deepEqual(held<Task[]>('tasks').map((t) => t.id), ['a', 'n']);
});

test('deleting several at once: the one that failed goes back where it was', async () => {
  const hooks = await setUp({
    deleteTask: async (id: string) => {
      if (id === 'b') throw new Error('offline');
    },
  });
  await seed('tasks', ['a', 'b', 'c', 'd'].map((id) => task(id)));
  await Promise.allSettled(['a', 'b', 'c'].map((id) => hooks.deleteTaskOptimistic(id)));
  assert.deepEqual(held<Task[]>('tasks').map((t) => t.id), ['b', 'd']);
});

test('a list that has not arrived is not made to look loaded, and is read after', async () => {
  const hooks = await setUp({ addTask: async () => task('n') });
  await seed('tasks', undefined);
  const again = mounted('tasks');
  await hooks.addTaskOptimistic({ courseId: 'c', title: 'New', dueDate: null } as never);
  assert.equal(held('tasks'), undefined);
  assert.equal(again.times, 1);
});

test('sessions, courses, notes and quizzes keep every overlapping change too', async () => {
  const soon = () => new Promise<void>((resolve) => setTimeout(resolve, 5));
  const hooks = await setUp({
    deleteSession: soon,
    updateCourse: soon,
    setNoteChecks: soon,
    deleteNote: soon,
    deleteQuiz: soon,
  });
  const rows = (...ids: string[]) => ids.map((id) => ({ id }));

  await seed('sessions', rows('a', 'b', 'c'));
  await Promise.all([hooks.deleteSessionOptimistic('a'), hooks.deleteSessionOptimistic('b')]);
  assert.deepEqual(held<Session[]>('sessions').map((s) => s.id), ['c']);

  await seed('courses', rows('a', 'b'));
  await Promise.all([hooks.updateCourseOptimistic('a', { code: 'A1' }), hooks.updateCourseOptimistic('b', { code: 'B1' })]);
  assert.deepEqual(held<Course[]>('courses').map((c) => c.code), ['A1', 'B1']);

  await seed('notes', { notes: rows('a', 'b', 'c'), available: true });
  await Promise.all([hooks.setNoteChecksOptimistic('a', {}), hooks.deleteNoteOptimistic('b')]);
  assert.deepEqual(held<StudyNotes>('notes').notes, [{ id: 'a', checks: {} }, { id: 'c' }]);

  await seed('quizzes', { quizzes: rows('a', 'b', 'c'), available: true });
  await Promise.all([hooks.deleteQuizOptimistic('a'), hooks.deleteQuizOptimistic('c')]);
  assert.deepEqual(held<Quizzes>('quizzes').quizzes.map((q) => q.id), ['b']);
});

test('a course order that did not save goes back, and leaves other changes alone', async () => {
  const order = door();
  const hooks = await setUp({ reorderCourses: () => order.wait, updateCourse: async () => undefined });
  await seed('courses', [{ id: 'a', position: 0 }, { id: 'b', position: 1 }]);
  const moved = hooks.reorderCoursesOptimistic(['b', 'a']);
  assert.deepEqual(held<Course[]>('courses').map((c) => c.id), ['b', 'a']);
  await hooks.updateCourseOptimistic('a', { code: 'A1' });
  order.refuse(new Error('no column'));
  await assert.rejects(moved);
  assert.deepEqual(held<Course[]>('courses'), [{ id: 'a', position: 0, code: 'A1' }, { id: 'b', position: 1 }]);
});
