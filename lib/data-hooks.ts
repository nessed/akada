'use client';

// Centralised SWR-backed read/write hooks for the planner data layer.
//
// Why this exists: every page used to mount, run db.isOnboardingComplete()
// then several db.get*() calls in series. Switching tabs re-ran the whole
// chain → 2-3s blank screens. With SWR the first visit warms a global cache
// (keyed per resource) and every subsequent navigation reads from memory.
//
// Mutations call the underlying db.*() then `mutate(key)` to revalidate.
// Several of the hot paths use optimistic updates so the UI doesn't wait
// on the network round-trip (toggle task, add task, log session, etc.).
//
// Cache keys are simple strings since this app is single-user. If we ever
// went multi-tenant on the client we'd want to scope keys per user.

import useSWR, { mutate } from 'swr';
import type {
  Course,
  RecallRecord,
  RecallRecordInput,
  RecallRecords,
  Session,
  Semester,
  NewSemesterInput,
  StudyNote,
  StudyNoteInput,
  StudyNotes,
  NoteCheckResult,
  NoteRead,
  Quiz,
  QuizAttempt,
  Quizzes,
  WeakPoints,
  WeakPointStatus,
  Task,
  UserSettings,
} from './data';
import { db } from './data';
import { NOT_SIGNED_IN } from './data/data-provider';
import { cleanReads } from './notes/reads';
import { cleanAttempts } from './quiz/format';

const KEY = {
  onboarding: 'onboarding-complete',
  courses: 'courses',
  sessions: 'sessions',
  tasks: 'tasks',
  activeSemester: 'active-semester',
  semesters: 'semesters',
  userSettings: 'user-settings',
  recall: 'recall',
  notes: 'notes',
  quizzes: 'quizzes',
  weakPoints: 'weak-points',
  deletedItems: 'deleted-items',
} as const;

/* ───────── Reads ───────── */

// `isLoading` below is "not read yet", and not SWR's own flag, which goes
// false when a read fails. A page that trusted that flag told a student whose
// courses had not arrived that they had none.

// What a list reads as before it has loaded. One array rather than a fresh
// `[]` per render, so memos keyed on a list still loading hold still.
const NONE = Object.freeze([]) as never[];

export function useOnboardingComplete() {
  const { data, error } = useSWR(KEY.onboarding, () =>
    db.isOnboardingComplete(),
  );
  return { onboarded: data, error, isLoading: data === undefined };
}

export function useCourses() {
  const { data, error, mutate: revalidate } = useSWR(KEY.courses, () =>
    readList(KEY.courses, () => db.getCourses()),
  );
  return { courses: data ?? NONE, error, isLoading: data === undefined, revalidate };
}

export function useSessions() {
  const { data, error, mutate: revalidate } = useSWR(KEY.sessions, () =>
    readList(KEY.sessions, () => db.getSessions()),
  );
  return { sessions: data ?? NONE, error, isLoading: data === undefined, revalidate };
}

export function useTasks() {
  const { data, error, mutate: revalidate } = useSWR(KEY.tasks, () =>
    readList(KEY.tasks, () => db.getTasks()),
  );
  return { tasks: data ?? NONE, error, isLoading: data === undefined, revalidate };
}

/** The semester Dashboard/Tasks/Timer currently write into. */
export function useActiveSemester() {
  const { data, error } = useSWR(KEY.activeSemester, () => db.getActiveSemester());
  return { semester: data ?? null, error, isLoading: data === undefined };
}

/** Every semester the user has, newest first, for the Settings archive list. */
export function useSemesters() {
  const { data, error, mutate: revalidate } = useSWR(KEY.semesters, () =>
    db.getSemesters(),
  );
  return { semesters: data ?? NONE, error, isLoading: data === undefined, revalidate };
}

/**
 * What has been kept for recall and answered, as stored. The reading of it,
 * with finished readings folded in and a schedule worked out, is useRecall
 * in lib/recall/use-recall.ts; this is only the rows.
 */
export function useRecallRecords() {
  const { data, error, isLoading, mutate: revalidate } = useSWR(KEY.recall, () =>
    db.getRecall(),
  );
  return {
    records: data?.records ?? NONE,
    /**
     * Whether the rows have actually been read. Not the same as not loading:
     * a first read that failed is not loading either, and its empty list is
     * not "nothing kept". Every row is written whole, so answering against a
     * list that never arrived would write one answer over a whole history.
     */
    loaded: data !== undefined,
    // Assumed there until a read says otherwise, so the page does not flash
    // a note about the database while the first read is in flight.
    available: data?.available ?? true,
    error,
    isLoading,
    revalidate,
  };
}

/**
 * Every note the student has, newest first. Not scoped to a semester.
 * `enabled: false` leaves the cache alone: for a caller that only needs the
 * notes some of the time, since every note carries its whole markdown.
 */
export function useNotes(enabled = true) {
  const { data, error, isLoading, mutate: revalidate } = useSWR(enabled ? KEY.notes : null, () =>
    readList(KEY.notes, () => db.getNotes()),
  );
  return {
    notes: data?.notes ?? NONE,
    loaded: data !== undefined,
    available: data?.available ?? true,
    error,
    isLoading,
    revalidate,
  };
}

/** Every quiz an assistant has sent, newest first. `enabled` as for useNotes. */
export function useQuizzes(enabled = true) {
  const { data, error, isLoading, mutate: revalidate } = useSWR(enabled ? KEY.quizzes : null, () =>
    readList(KEY.quizzes, () => db.getQuizzes()),
  );
  return {
    quizzes: data?.quizzes ?? NONE,
    loaded: data !== undefined,
    available: data?.available ?? true,
    error,
    isLoading,
    revalidate,
  };
}

export function useWeakPoints() {
  const { data, error, isLoading } = useSWR(KEY.weakPoints, () =>
    readList(KEY.weakPoints, () => db.getWeakPoints()),
  );
  return {
    weakPoints: data?.weakPoints ?? NONE,
    loaded: data !== undefined,
    available: data?.available ?? true,
    error,
    isLoading,
  };
}

/** What Claude deleted and can still be restored: none, for a list that cannot be read. */
export function useDeletedItems() {
  const { data } = useSWR(KEY.deletedItems, () => db.getDeletedItems());
  return data ?? NONE;
}

export function useUserSettings() {
  const { data, error } = useSWR(KEY.userSettings, () =>
    db.getUserSettings(),
  );
  return { settings: data ?? null, error, isLoading: data === undefined };
}

/** The reads every screen waits on. */
const PLANNER_KEYS: string[] = [KEY.onboarding, KEY.courses, KEY.sessions, KEY.tasks, KEY.userSettings];

/** One of them has failed and has nothing older to show in its place. */
export function usePlannerFailed(): boolean {
  const reads = [useOnboardingComplete(), useCourses(), useSessions(), useTasks(), useUserSettings()];
  return reads.some((read) => read.isLoading && Boolean(read.error));
}

/** Ask again for whatever has not arrived. */
export async function retryPlannerReads(): Promise<void> {
  await Promise.allSettled(PLANNER_KEYS.map((key) => mutate(key)));
}

/** Nobody is signed in, as opposed to a server that did not answer. */
export function isSignedOut(error: unknown): boolean {
  return error instanceof Error && error.message === NOT_SIGNED_IN;
}

/* ───────── Helpers ───────── */

// Optimistic id used for newly-created records before the server returns one.
// Pages should treat any id starting with `optimistic-` as not-yet-persisted.
function optimisticId() {
  return `optimistic-${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso() {
  return new Date().toISOString();
}

/* ───────── Changing a list ───────── */

type Traffic = { reads: number; writes: number; readAgain: boolean };
const traffic = new Map<string, Traffic>();

function trafficOf(key: string): Traffic {
  let on = traffic.get(key);
  if (!on) traffic.set(key, (on = { reads: 0, writes: 0, readAgain: false }));
  return on;
}

/** Reads a list, noting when a write was out at the same time: see changeList. */
async function readList<T>(key: string, read: () => Promise<T>): Promise<T> {
  const on = trafficOf(key);
  on.reads += 1;
  if (on.writes > 0) on.readAgain = true;
  try {
    return await read();
  } finally {
    on.reads -= 1;
  }
}

/**
 * Changes a cached list on the spot, then writes it.
 *
 * Every write to tasks, sessions, courses, notes, quizzes and weak points goes
 * through here, because several can be out at once: ticking three tasks is
 * three writes. SWR's own optimistic updates hand each of them the list as it
 * was before any began and keep the last one's result, so the other two ticks
 * came off the screen. Here each change is made to the list as it stands, and
 * a write that fails takes back only its own row.
 *
 * A read that overlaps a write may have missed it, so the list is read once
 * more when the last write is done. It is also read after a failure, and when
 * it had not been read at all: a list still loading is left alone, or the one
 * new row would pass for everything there is.
 */
async function changeList<D, R>(
  key: string,
  change: {
    /** The list with the change made. */
    now: (current: D) => D;
    write: () => Promise<R>;
    /** What the database sent back, put into the list. */
    landed?: (current: D, result: R) => D;
    /** The list with this change, and nothing else, taken back out. */
    undo: (current: D, before: D) => D;
  },
): Promise<R> {
  const on = trafficOf(key);
  on.writes += 1;
  if (on.reads > 0) on.readAgain = true;
  let before: D | undefined;
  const edit = (apply: (current: D) => D) =>
    void mutate<D | undefined>(
      key,
      (current) => (current === undefined ? undefined : apply(current)),
      { revalidate: false },
    );
  edit((current) => {
    before = current;
    return change.now(current);
  });
  if (before === undefined) on.readAgain = true;
  try {
    const result = await change.write();
    if (change.landed) edit((current) => change.landed!(current, result));
    return result;
  } catch (error) {
    on.readAgain = true;
    if (before !== undefined) edit((current) => change.undo(current, before as D));
    throw error;
  } finally {
    on.writes -= 1;
    if (on.writes === 0 && on.readAgain) {
      on.readAgain = false;
      void mutate(key);
    }
  }
}

type Row = { id: string };

const withoutRow = <T extends Row>(list: T[], id: string): T[] => list.filter((row) => row.id !== id);

/** The saved row in place of its stand-in, once, wherever the stand-in was. */
function landRow<T extends Row>(list: T[], standInId: string, saved: T): T[] {
  const rest = list.filter((row) => row.id !== saved.id);
  return rest.some((row) => row.id === standInId)
    ? rest.map((row) => (row.id === standInId ? saved : row))
    : [...rest, saved];
}

/** A deleted row, back where it was. */
function putBackRow<T extends Row>(list: T[], before: T[], id: string): T[] {
  const at = before.findIndex((row) => row.id === id);
  if (at === -1 || list.some((row) => row.id === id)) return list;
  return [...list.slice(0, at), before[at], ...list.slice(at)];
}

const patchRow = <T extends Row>(list: T[], id: string, patch: Partial<T>): T[] =>
  list.map((row) => (row.id === id ? { ...row, ...patch } : row));

/** Takes a patch back off a row, except where a later change has already replaced it. */
function unpatchRow<T extends Row>(list: T[], before: T[], id: string, patch: Partial<T>): T[] {
  const was = before.find((row) => row.id === id);
  if (!was) return list;
  return list.map((row) => {
    if (row.id !== id) return row;
    const back = { ...row };
    for (const field of Object.keys(patch) as (keyof T)[]) {
      if (Object.is(row[field], patch[field])) back[field] = was[field];
    }
    return back;
  });
}

/* ───────── Course mutations ───────── */

export async function addCourseOptimistic(
  course: Omit<Course, 'id' | 'createdAt'>,
): Promise<Course> {
  const optimistic: Course = {
    ...course,
    id: optimisticId(),
    createdAt: nowIso(),
  };
  await changeList<Course[], Course>(KEY.courses, {
    now: (list) => [...list, optimistic],
    write: () => db.addCourse(course),
    landed: (list, saved) => landRow(list, optimistic.id, saved),
    undo: (list) => withoutRow(list, optimistic.id),
  });
  return optimistic;
}

export async function updateCourseOptimistic(
  id: string,
  patch: Partial<Course>,
) {
  await changeList<Course[], unknown>(KEY.courses, {
    now: (list) => patchRow(list, id, patch),
    write: () => db.updateCourse(id, patch),
    undo: (list, before) => unpatchRow(list, before, id, patch),
  });
}

/**
 * Writes the order courses were dragged into, from wherever they were
 * dragged: the dashboard's stack of cards, or the list in Settings.
 *
 * `orderedIds` is the whole visible list, first one first. The cache is
 * rewritten before the write leaves so letting go feels instant, and a
 * failure puts the old order back and rethrows, which is what lets the list
 * that asked for the move say the order did not save. Ordering is the one
 * course write allowed to be unavailable: against a database that has not run
 * the latest supabase/schema.sql it throws, and everything else still works.
 */
export async function reorderCoursesOptimistic(orderedIds: string[]) {
  const rank = new Map(orderedIds.map((id, index) => [id, index]));
  // Courses the caller did not name — one added in another tab, say — keep
  // the position they had and settle after the ones that were placed.
  const inOrder = (list: Course[], order: Map<string, number>) =>
    [...list].sort(
      (a, b) =>
        (order.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
        (order.get(b.id) ?? Number.MAX_SAFE_INTEGER),
    );
  await changeList<Course[], unknown>(KEY.courses, {
    now: (list) =>
      inOrder(
        list.map((course) => {
          const position = rank.get(course.id);
          return position === undefined ? course : { ...course, position };
        }),
        rank,
      ),
    write: () => db.reorderCourses(orderedIds),
    undo: (list, before) => {
      const were = new Map(before.map((course) => [course.id, course.position]));
      return inOrder(
        list.map((course) => (were.has(course.id) ? { ...course, position: were.get(course.id) } : course)),
        new Map(before.map((course, index) => [course.id, index])),
      );
    },
  });
}

export async function deleteCourseOptimistic(id: string) {
  await changeList<Course[], unknown>(KEY.courses, {
    now: (list) => withoutRow(list, id),
    write: () => db.deleteCourse(id),
    undo: (list, before) => putBackRow(list, before, id),
  });
  // Sessions/tasks may reference this course, invalidate them. Its recall
  // went with it through the cascade.
  mutate(KEY.sessions);
  mutate(KEY.tasks);
  mutate(KEY.recall);
}

/* ───────── Task mutations ───────── */

/**
 * Returns the row as it was actually written, not the optimistic stand-in.
 *
 * The two differ in the one way that matters to a caller with more to say:
 * the id. Undoing the delete of a finished task has to write the task and
 * then put its tick back, and the optimistic id is not a row anything can be
 * written to.
 */
export async function addTaskOptimistic(
  task: Omit<Task, 'id' | 'createdAt' | 'completed' | 'completedAt'>,
): Promise<Task> {
  const optimistic: Task = {
    ...task,
    id: optimisticId(),
    completed: false,
    completedAt: null,
    createdAt: nowIso(),
  };
  return changeList<Task[], Task>(KEY.tasks, {
    now: (list) => [...list, optimistic],
    write: () => db.addTask(task),
    landed: (list, saved) => landRow(list, optimistic.id, saved),
    undo: (list) => withoutRow(list, optimistic.id),
  });
}

export async function updateTaskOptimistic(id: string, patch: Partial<Task>) {
  // A task moved to another course leaves its place in the old list behind,
  // as both adapters do, so it reads at the bottom of the new one straight away.
  const patchOn = (list: Task[]): Partial<Task> => {
    const held = list.find((task) => task.id === id);
    return held && patch.courseId !== undefined && patch.courseId !== held.courseId
      ? { ...patch, position: undefined }
      : patch;
  };
  await changeList<Task[], unknown>(KEY.tasks, {
    now: (list) => patchRow(list, id, patchOn(list)),
    write: () => db.updateTask(id, patch),
    undo: (list, before) => unpatchRow(list, before, id, patchOn(before)),
  });
}

/**
 * Writes the order one course's open tasks were dragged into, the way
 * reorderCoursesOptimistic writes the dashboard's. Every list sorts through
 * compareTaskOrder, so setting the positions is enough to redraw it. Throws
 * where the database has no tasks.sort_order, after putting the rows back.
 */
export async function reorderTasksOptimistic(orderedIds: string[]) {
  const rank = new Map<string, Task['position']>(orderedIds.map((id, index) => [id, index]));
  const place = (list: Task[], places: Map<string, Task['position']>) =>
    list.map((task) => (places.has(task.id) ? { ...task, position: places.get(task.id) } : task));
  await changeList<Task[], unknown>(KEY.tasks, {
    now: (list) => place(list, rank),
    write: () => db.reorderTasks(orderedIds),
    undo: (list, before) =>
      place(list, new Map(before.filter((task) => rank.has(task.id)).map((task) => [task.id, task.position]))),
  });
}

export async function toggleTaskOptimistic(task: Task) {
  const next: Partial<Task> = {
    completed: !task.completed,
    completedAt: !task.completed ? nowIso() : null,
    // Reopened, a task is not finished any way at all, skipped included. A
    // plain tick says nothing about how, so it writes nothing there.
    ...(task.completed ? { completedVia: null } : {}),
  };
  return updateTaskOptimistic(task.id, next);
}

/**
 * Takes a task off the list without it being done: it leaves the list the
 * way a finished one does, and nothing that reads finished work as work
 * (recall, pages, a study day, Finished early) ever counts it.
 */
export async function skipTaskOptimistic(task: Task) {
  return updateTaskOptimistic(task.id, {
    completed: true,
    completedAt: nowIso(),
    completedVia: 'skip',
  });
}

export async function deleteTaskOptimistic(id: string) {
  await changeList<Task[], unknown>(KEY.tasks, {
    now: (list) => withoutRow(list, id),
    write: () => db.deleteTask(id),
    undo: (list, before) => putBackRow(list, before, id),
  });
  // A note studied under the task is unlinked by the database (and by the
  // local adapter). The cache is unlinked the same way rather than every
  // note's markdown being read back to learn it.
  void mutate(
    KEY.notes,
    (current: StudyNotes | undefined) =>
      current?.notes.some((note) => note.taskId === id)
        ? { ...current, notes: current.notes.map((note) => (note.taskId === id ? { ...note, taskId: null } : note)) }
        : current,
    { revalidate: false },
  );
}

/* ───────── Session mutations ───────── */

/** Writes a sitting, and hands back the row as the database kept it. */
export async function addSessionOptimistic(
  session: Omit<Session, 'id' | 'createdAt'>,
): Promise<Session> {
  const optimistic: Session = {
    ...session,
    id: optimisticId(),
    createdAt: nowIso(),
  };
  return changeList<Session[], Session>(KEY.sessions, {
    now: (list) => [optimistic, ...list],
    write: () => db.addSession(session),
    // A sitting already logged from another device comes back as that row,
    // which may be in the list already.
    landed: (list, saved) => landRow(list, optimistic.id, saved),
    undo: (list) => withoutRow(list, optimistic.id),
  });
}

export async function deleteSessionOptimistic(id: string) {
  await changeList<Session[], unknown>(KEY.sessions, {
    now: (list) => withoutRow(list, id),
    write: () => db.deleteSession(id),
    undo: (list, before) => putBackRow(list, before, id),
  });
}

/* ───────── Recall mutations ───────── */

/** The stored list with one thing written into it, by key. */
function placeRecall(current: RecallRecords | undefined, record: RecallRecord): RecallRecords {
  const list = current?.records ?? [];
  const at = list.findIndex((item) => item.key === record.key);
  const records = at === -1 ? [...list, record] : list.map((item, i) => (i === at ? record : item));
  return { records, available: current?.available ?? true };
}

/**
 * Recall writes, one at a time.
 *
 * SWR hands every mutation of a key the list as it was before any of them
 * began, and keeps only the result of the last to start. Two writes in flight
 * at once, letting go of one line on a course page and then another before
 * the first had saved, therefore put the first line back on screen until the
 * next refetch. Queued, each write starts from the list the one before it
 * left. A write is a single small upsert, so the wait is not felt.
 */
let recallWrites: Promise<unknown> = Promise.resolve();
/**
 * How long one write may hold the line. A request on a dead connection has no
 * timeout of its own, and every answer after it would otherwise wait behind
 * it for good; past this the next write goes ahead and the slow one still
 * lands, or fails, on its own.
 */
const RECALL_WRITE_PATIENCE_MS = 10_000;
function inTurn<T>(write: () => Promise<T>): Promise<T> {
  const run = recallWrites.then(write, write);
  recallWrites = Promise.race([
    run,
    new Promise((resolve) => setTimeout(resolve, RECALL_WRITE_PATIENCE_MS)),
  ]).catch(() => undefined);
  return run;
}

/**
 * Every recall write leaves a list that has not been read yet unread.
 *
 * An optimistic row written into an empty cache would make the list look
 * loaded with that one row in it, and SWR throws away a first read that was
 * still in flight when a write began, so the one row would stand in for
 * everything stored until the next refetch. A screen reading it then takes
 * every stored answer for missing, and the next answer is written whole over
 * a real history. So with nothing read yet, the write goes straight to the
 * database, the cache is left alone, and the list is read fresh afterwards.
 */
const readIfUnread = (data: RecallRecords | undefined) => data === undefined;

/**
 * Writes one kept thing whole: a first answer, a later one, a let go, or an
 * answer taken back. The cache is written first so the next card is already
 * there when the tap lands, and a failure puts the old list back and
 * rethrows, which is what lets the deck say the answer did not save.
 */
export function saveRecallOptimistic(input: RecallRecordInput): Promise<RecallRecord> {
  return inTurn(async () => {
    let written: RecallRecord | null = null;
    await mutate<RecallRecords | undefined>(
      KEY.recall,
      async (current) => {
        const saved = await db.saveRecall(input);
        written = saved;
        return current && placeRecall(current, saved);
      },
      {
        optimisticData: (current) => {
          if (!current) return current;
          const held = current.records.find((item) => item.key === input.key);
          return placeRecall(current, {
            ...input,
            id: held?.id ?? optimisticId(),
            createdAt: held?.createdAt ?? nowIso(),
          });
        },
        rollbackOnError: true,
        populateCache: true,
        revalidate: readIfUnread,
      },
    );
    if (!written) throw new Error('That did not save.');
    return written as RecallRecord;
  });
}

/**
 * Keeps things without overwriting anything already kept: see
 * DataProvider.keepRecall. On screen, a thing already there keeps its
 * answers and loses only its let go.
 */
export function keepRecallOptimistic(inputs: RecallRecordInput[]): Promise<RecallRecord[]> {
  return inTurn(async () => {
    let written: RecallRecord[] = [];
    await mutate<RecallRecords | undefined>(
      KEY.recall,
      async (current) => {
        written = await db.keepRecall(inputs);
        return current && written.reduce(placeRecall, current);
      },
      {
        optimisticData: (current) =>
          current &&
          inputs.reduce<RecallRecords>((list, input) => {
            const held = list.records.find((item) => item.key === input.key);
            return placeRecall(
              list,
              held
                ? { ...held, letGo: false }
                : { ...input, letGo: false, id: optimisticId(), createdAt: nowIso() },
            );
          }, current),
        rollbackOnError: true,
        populateCache: true,
        revalidate: readIfUnread,
      },
    );
    return written;
  });
}

/** Takes a row away entirely. Undo's, for a reading that had never been answered. */
export function deleteRecallOptimistic(key: string): Promise<void> {
  return inTurn(async () => {
    await mutate<RecallRecords | undefined>(
      KEY.recall,
      async (current) => {
        await db.deleteRecall(key);
        return current && withoutRecall(current, key);
      },
      {
        optimisticData: (current) => current && withoutRecall(current, key),
        rollbackOnError: true,
        populateCache: true,
        revalidate: readIfUnread,
      },
    );
  });
}

function withoutRecall(current: RecallRecords, key: string): RecallRecords {
  return {
    records: current.records.filter((item) => item.key !== key),
    available: current.available,
  };
}

/* ───────── Settings & semester ───────── */

export async function updateUserSettingsOptimistic(patch: Partial<UserSettings>) {
  await mutate(
    KEY.userSettings,
    async (current: UserSettings | null | undefined) => {
      await db.updateUserSettings(patch);
      const base = current ?? {
        displayName: '',
        dailyGoalHours: 4,
        avatarUrl: '',
      };
      return { ...base, ...patch };
    },
    {
      optimisticData: (current: UserSettings | null | undefined) => {
        const base = current ?? {
          displayName: '',
          dailyGoalHours: 4,
          avatarUrl: '',
        };
        return { ...base, ...patch };
      },
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
}

/**
 * Starts a new semester and makes it active. Every course/task/session read
 * is scoped to the active semester, so the moment this resolves, Dashboard,
 * Tasks and Timer are looking at a blank slate, the previous semester's
 * data hasn't gone anywhere, it's just no longer what "active" points at.
 * Those three caches have to be dropped, not just the semester ones, or the
 * UI would keep showing the old semester's courses until something else
 * happened to trigger a refetch.
 */
export async function createSemesterOptimistic(input: NewSemesterInput): Promise<Semester> {
  const created = await db.createSemester(input);
  await Promise.all([
    mutate(KEY.activeSemester, created, { revalidate: false }),
    mutate(KEY.semesters),
    mutate(KEY.courses, [], { revalidate: false }),
    mutate(KEY.tasks, [], { revalidate: false }),
    mutate(KEY.sessions, [], { revalidate: false }),
    mutate(KEY.recall, { records: [], available: true }, { revalidate: false }),
  ]);
  return created;
}

export async function updateSemesterDates(id: string, startDate: string, endDate: string) {
  await db.updateSemesterDates(id, startDate, endDate);
  await Promise.all([mutate(KEY.semesters), mutate(KEY.activeSemester)]);
}

export async function deleteSemesterOptimistic(id: string) {
  await db.deleteSemester(id);
  await Promise.all([
    mutate(KEY.semesters),
    mutate(KEY.activeSemester),
    mutate(KEY.courses),
    mutate(KEY.tasks),
    mutate(KEY.sessions),
    mutate(KEY.recall),
  ]);
}

/* ───────── Lifecycle ───────── */

export async function markOnboardingComplete() {
  await db.setOnboardingComplete();
  await mutate(KEY.onboarding, true, { revalidate: false });
}

/** The timer lives in its own context: the caller clears it, once this has worked. */
export async function resetAllData() {
  await db.resetAll();
  // Wipe every cached resource so pages re-fetch fresh.
  await Promise.all([
    mutate(KEY.onboarding, false, { revalidate: false }),
    mutate(KEY.courses, [], { revalidate: false }),
    mutate(KEY.sessions, [], { revalidate: false }),
    mutate(KEY.tasks, [], { revalidate: false }),
    mutate(KEY.activeSemester, null, { revalidate: false }),
    mutate(KEY.semesters, [], { revalidate: false }),
    mutate(KEY.userSettings, null, { revalidate: false }),
    mutate(KEY.recall, { records: [], available: true }, { revalidate: false }),
    mutate(KEY.notes, { notes: [], available: true }, { revalidate: false }),
    mutate(KEY.quizzes, { quizzes: [], available: true }, { revalidate: false }),
    mutate(KEY.weakPoints, { weakPoints: [], available: true }, { revalidate: false }),
    mutate(KEY.deletedItems, [], { revalidate: false }),
  ]);
}

/**
 * Erase the account itself. The rows go with it through the database's own
 * cascades, so this is `resetAllData` plus the auth record, and there is
 * nothing to come back to afterwards.
 */
export async function deleteAccountAndData() {
  await db.deleteAccount();
  await Promise.all([
    mutate(KEY.onboarding, false, { revalidate: false }),
    mutate(KEY.courses, [], { revalidate: false }),
    mutate(KEY.sessions, [], { revalidate: false }),
    mutate(KEY.tasks, [], { revalidate: false }),
    mutate(KEY.activeSemester, null, { revalidate: false }),
    mutate(KEY.semesters, [], { revalidate: false }),
    mutate(KEY.userSettings, null, { revalidate: false }),
    mutate(KEY.recall, { records: [], available: true }, { revalidate: false }),
    mutate(KEY.notes, { notes: [], available: true }, { revalidate: false }),
    mutate(KEY.quizzes, { quizzes: [], available: true }, { revalidate: false }),
    mutate(KEY.weakPoints, { weakPoints: [], available: true }, { revalidate: false }),
    mutate(KEY.deletedItems, [], { revalidate: false }),
  ]);
}

/* ───────── Note mutations ───────── */

function placeNote(current: StudyNotes, note: StudyNote): StudyNotes {
  return { notes: [note, ...withoutRow(current.notes, note.id)], available: true };
}

/**
 * Writes a note and returns it as stored. Not optimistic: a new note's id
 * comes from the database, and the page opens the note by it.
 */
export async function saveNote(input: StudyNoteInput): Promise<StudyNote> {
  return changeList<StudyNotes, StudyNote>(KEY.notes, {
    now: (current) => current,
    write: () => db.saveNote(input),
    landed: placeNote,
    undo: (current) => current,
  });
}

/** Patches one note in the cached list, writes it, and takes the patch off again if that fails. */
async function changeNote(id: string, patch: Partial<StudyNote>, write: () => Promise<void>) {
  await changeList<StudyNotes, unknown>(KEY.notes, {
    now: (current) => ({ ...current, notes: patchRow(current.notes, id, patch) }),
    write,
    undo: (current, before) => ({ ...current, notes: unpatchRow(current.notes, before.notes, id, patch) }),
  });
}

export function setNoteChecksOptimistic(id: string, checks: Record<string, NoteCheckResult>) {
  return changeNote(id, { checks }, () => db.setNoteChecks(id, checks));
}

/** Puts a note under a task (and its course), or takes it out from under one. */
export function setNoteStudyOptimistic(id: string, patch: { taskId?: string | null; courseId?: string | null }) {
  const next: Partial<StudyNote> = {};
  if (patch.taskId !== undefined) next.taskId = patch.taskId;
  if (patch.courseId !== undefined) next.courseId = patch.courseId;
  return changeNote(id, next, () => db.setNoteStudy(id, patch));
}

/** Adds one timed read-through to a note, keeping the last MAX_READS. */
export function addNoteReadOptimistic(note: StudyNote, read: NoteRead) {
  const reads = cleanReads([...note.reads, read]);
  return changeNote(note.id, { reads }, () => db.setNoteReads(note.id, reads));
}

export async function deleteNoteOptimistic(id: string) {
  await changeList<StudyNotes, unknown>(KEY.notes, {
    now: (current) => ({ ...current, notes: withoutRow(current.notes, id) }),
    write: () => db.deleteNote(id),
    undo: (current, before) => ({ ...current, notes: putBackRow(current.notes, before.notes, id) }),
  });
}

/* ───────── Quiz mutations ───────── */

/** Files one sitting of a quiz under it, keeping the last QUIZ_ATTEMPTS_MAX. */
export async function addQuizAttemptOptimistic(quiz: Quiz, attempt: QuizAttempt) {
  const attempts = cleanAttempts([...quiz.attempts, attempt]);
  await changeList<Quizzes, QuizAttempt[]>(KEY.quizzes, {
    now: (current) => ({ ...current, quizzes: patchRow(current.quizzes, quiz.id, { attempts }) }),
    write: () => db.addQuizAttempt(quiz.id, attempt),
    landed: (current, stored) => ({
      ...current,
      quizzes: patchRow(current.quizzes, quiz.id, { attempts: stored }),
    }),
    undo: (current, before) => ({
      ...current,
      quizzes: unpatchRow(current.quizzes, before.quizzes, quiz.id, { attempts }),
    }),
  });
}

export async function deleteQuizOptimistic(id: string) {
  await changeList<Quizzes, unknown>(KEY.quizzes, {
    now: (current) => ({ ...current, quizzes: withoutRow(current.quizzes, id) }),
    write: () => db.deleteQuiz(id),
    undo: (current, before) => ({ ...current, quizzes: putBackRow(current.quizzes, before.quizzes, id) }),
  });
}

/** Ticks a weak point fixed, or open again, on the spot. */
export async function setWeakPointStatusOptimistic(id: string, status: WeakPointStatus) {
  const patch = { status, fixedAt: status === 'fixed' ? new Date().toISOString() : null };
  await changeList<WeakPoints, unknown>(KEY.weakPoints, {
    now: (current) => ({ ...current, weakPoints: patchRow(current.weakPoints, id, patch) }),
    write: () => db.setWeakPointStatus(id, status),
    undo: (current, before) => ({
      ...current,
      weakPoints: unpatchRow(current.weakPoints, before.weakPoints, id, patch),
    }),
  });
}

/** Takes a weak point off the books entirely, not just off the open list. */
export async function deleteWeakPointOptimistic(id: string) {
  await changeList<WeakPoints, unknown>(KEY.weakPoints, {
    now: (current) => ({ ...current, weakPoints: withoutRow(current.weakPoints, id) }),
    write: () => db.deleteWeakPoint(id),
    undo: (current, before) => ({ ...current, weakPoints: putBackRow(current.weakPoints, before.weakPoints, id) }),
  });
}

/**
 * Puts back one thing Claude deleted. Every list is read again rather than
 * patched: what came back may have links to rows in the others. The list is
 * read again after a failure too, since the usual one is that it is already
 * back.
 */
export async function restoreDeletedItem(id: string) {
  try {
    await db.restoreDeletedItem(id);
  } finally {
    await Promise.allSettled([
      mutate(KEY.deletedItems),
      ...[KEY.tasks, KEY.sessions, KEY.notes, KEY.quizzes, KEY.weakPoints].map((key) => mutate(key)),
    ]);
  }
}
