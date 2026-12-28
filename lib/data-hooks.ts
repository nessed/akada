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
import { clearStoredTimerState } from './timer-context';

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
    db.getCourses(),
  );
  return { courses: data ?? NONE, error, isLoading: data === undefined, revalidate };
}

export function useSessions() {
  const { data, error, mutate: revalidate } = useSWR(KEY.sessions, () =>
    db.getSessions(),
  );
  return { sessions: data ?? NONE, error, isLoading: data === undefined, revalidate };
}

export function useTasks() {
  const { data, error, mutate: revalidate } = useSWR(KEY.tasks, () =>
    db.getTasks(),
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
  const { data, error, isLoading, mutate: revalidate } = useSWR(enabled ? KEY.notes : null, () => db.getNotes());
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
  const { data, error, isLoading, mutate: revalidate } = useSWR(enabled ? KEY.quizzes : null, () => db.getQuizzes());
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
  const { data, error, isLoading } = useSWR(KEY.weakPoints, () => db.getWeakPoints());
  return {
    weakPoints: data?.weakPoints ?? NONE,
    loaded: data !== undefined,
    available: data?.available ?? true,
    error,
    isLoading,
  };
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

/* ───────── Course mutations ───────── */

export async function addCourseOptimistic(
  course: Omit<Course, 'id' | 'createdAt'>,
): Promise<Course> {
  const optimistic: Course = {
    ...course,
    id: optimisticId(),
    createdAt: nowIso(),
  };
  await mutate(
    KEY.courses,
    async (current: Course[] | undefined) => {
      const list = current ?? [];
      const saved = await db.addCourse(course);
      return [...list.filter((c) => c.id !== optimistic.id), saved];
    },
    {
      optimisticData: (current: Course[] | undefined) => [
        ...(current ?? []),
        optimistic,
      ],
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
  return optimistic;
}

export async function updateCourseOptimistic(
  id: string,
  patch: Partial<Course>,
) {
  await mutate(
    KEY.courses,
    async (current: Course[] | undefined) => {
      await db.updateCourse(id, patch);
      const list = current ?? [];
      return list.map((c) => (c.id === id ? { ...c, ...patch } : c));
    },
    {
      optimisticData: (current: Course[] | undefined) =>
        (current ?? []).map((c) => (c.id === id ? { ...c, ...patch } : c)),
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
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
  const place = (current: Course[] | undefined) =>
    [...(current ?? [])]
      .map((course) => {
        const position = rank.get(course.id);
        return position === undefined ? course : { ...course, position };
      })
      .sort(
        (a, b) =>
          (rank.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
          (rank.get(b.id) ?? Number.MAX_SAFE_INTEGER),
      );
  await mutate(
    KEY.courses,
    async (current: Course[] | undefined) => {
      await db.reorderCourses(orderedIds);
      return place(current);
    },
    {
      optimisticData: place,
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
}

export async function deleteCourseOptimistic(id: string) {
  await mutate(
    KEY.courses,
    async (current: Course[] | undefined) => {
      await db.deleteCourse(id);
      return (current ?? []).filter((c) => c.id !== id);
    },
    {
      optimisticData: (current: Course[] | undefined) =>
        (current ?? []).filter((c) => c.id !== id),
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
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
  let written = optimistic;
  await mutate(
    KEY.tasks,
    async (current: Task[] | undefined) => {
      const saved = await db.addTask(task);
      written = saved;
      const list = current ?? [];
      return [...list.filter((t) => t.id !== optimistic.id), saved];
    },
    {
      optimisticData: (current: Task[] | undefined) => [
        ...(current ?? []),
        optimistic,
      ],
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
  return written;
}

export async function updateTaskOptimistic(id: string, patch: Partial<Task>) {
  // A task moved to another course leaves its place in the old list behind,
  // as both adapters do, so it reads at the bottom of the new one straight away.
  const apply = (t: Task): Task =>
    t.id !== id
      ? t
      : patch.courseId !== undefined && patch.courseId !== t.courseId
        ? { ...t, ...patch, position: undefined }
        : { ...t, ...patch };
  await mutate(
    KEY.tasks,
    async (current: Task[] | undefined) => {
      await db.updateTask(id, patch);
      return (current ?? []).map(apply);
    },
    {
      optimisticData: (current: Task[] | undefined) => (current ?? []).map(apply),
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
}

/**
 * Writes the order one course's open tasks were dragged into, the way
 * reorderCoursesOptimistic writes the dashboard's. Every list sorts through
 * compareTaskOrder, so setting the positions is enough to redraw it. Throws
 * where the database has no tasks.sort_order, after putting the rows back.
 */
export async function reorderTasksOptimistic(orderedIds: string[]) {
  const rank = new Map(orderedIds.map((id, index) => [id, index]));
  const place = (current: Task[] | undefined) =>
    (current ?? []).map((task) => {
      const position = rank.get(task.id);
      return position === undefined ? task : { ...task, position };
    });
  await mutate(
    KEY.tasks,
    async (current: Task[] | undefined) => {
      await db.reorderTasks(orderedIds);
      return place(current);
    },
    {
      optimisticData: place,
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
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
  await mutate(
    KEY.tasks,
    async (current: Task[] | undefined) => {
      await db.deleteTask(id);
      return (current ?? []).filter((t) => t.id !== id);
    },
    {
      optimisticData: (current: Task[] | undefined) =>
        (current ?? []).filter((t) => t.id !== id),
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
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
): Promise<Session | null> {
  const optimistic: Session = {
    ...session,
    id: optimisticId(),
    createdAt: nowIso(),
  };
  let written: Session | null = null;
  await mutate(
    KEY.sessions,
    async (current: Session[] | undefined) => {
      const saved = await db.addSession(session);
      written = saved;
      const list = current ?? [];
      // A sitting already logged from another device comes back as that row,
      // which may be in the list already.
      return [saved, ...list.filter((s) => s.id !== optimistic.id && s.id !== saved.id)];
    },
    {
      optimisticData: (current: Session[] | undefined) => [
        optimistic,
        ...(current ?? []),
      ],
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
  return written;
}

export async function deleteSessionOptimistic(id: string) {
  await mutate(
    KEY.sessions,
    async (current: Session[] | undefined) => {
      await db.deleteSession(id);
      return (current ?? []).filter((s) => s.id !== id);
    },
    {
      optimisticData: (current: Session[] | undefined) =>
        (current ?? []).filter((s) => s.id !== id),
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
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

export async function resetAllData() {
  clearStoredTimerState();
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
  ]);
}

/**
 * Erase the account itself. The rows go with it through the database's own
 * cascades, so this is `resetAllData` plus the auth record, and there is
 * nothing to come back to afterwards.
 */
export async function deleteAccountAndData() {
  clearStoredTimerState();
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
  ]);
}

/* ───────── Note mutations ───────── */

function placeNote(current: StudyNotes | undefined, note: StudyNote): StudyNotes {
  const notes = (current?.notes ?? []).filter((n) => n.id !== note.id);
  return { notes: [note, ...notes], available: true };
}

/**
 * Writes a note and returns it as stored. Not optimistic: a new note's id
 * comes from the database, and the page opens the note by it.
 */
export async function saveNote(input: StudyNoteInput): Promise<StudyNote> {
  const saved = await db.saveNote(input);
  await mutate(KEY.notes, (current: StudyNotes | undefined) => placeNote(current, saved), { revalidate: false });
  return saved;
}

export async function setNoteChecksOptimistic(id: string, checks: Record<string, NoteCheckResult>) {
  await mutate(
    KEY.notes,
    async (current: StudyNotes | undefined) => {
      await db.setNoteChecks(id, checks);
      return { notes: (current?.notes ?? []).map((n) => (n.id === id ? { ...n, checks } : n)), available: true };
    },
    {
      optimisticData: (current: StudyNotes | undefined) => ({
        notes: (current?.notes ?? []).map((n) => (n.id === id ? { ...n, checks } : n)),
        available: current?.available ?? true,
      }),
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
}

/** Patches one note in the cached list. */
function patchNote(current: StudyNotes | undefined, id: string, patch: Partial<StudyNote>): StudyNotes {
  return {
    notes: (current?.notes ?? []).map((n) => (n.id === id ? { ...n, ...patch } : n)),
    available: current?.available ?? true,
  };
}

/** Puts a note under a task (and its course), or takes it out from under one. */
export async function setNoteStudyOptimistic(id: string, patch: { taskId?: string | null; courseId?: string | null }) {
  const next: Partial<StudyNote> = {};
  if (patch.taskId !== undefined) next.taskId = patch.taskId;
  if (patch.courseId !== undefined) next.courseId = patch.courseId;
  await mutate(
    KEY.notes,
    async (current: StudyNotes | undefined) => {
      await db.setNoteStudy(id, patch);
      return patchNote(current, id, next);
    },
    {
      optimisticData: (current: StudyNotes | undefined) => patchNote(current, id, next),
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
}

/** Adds one timed read-through to a note, keeping the last MAX_READS. */
export async function addNoteReadOptimistic(note: StudyNote, read: NoteRead) {
  const reads = cleanReads([...note.reads, read]);
  await mutate(
    KEY.notes,
    async (current: StudyNotes | undefined) => {
      await db.setNoteReads(note.id, reads);
      return patchNote(current, note.id, { reads });
    },
    {
      optimisticData: (current: StudyNotes | undefined) => patchNote(current, note.id, { reads }),
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
}

export async function deleteNoteOptimistic(id: string) {
  await mutate(
    KEY.notes,
    async (current: StudyNotes | undefined) => {
      await db.deleteNote(id);
      return { notes: (current?.notes ?? []).filter((n) => n.id !== id), available: true };
    },
    {
      optimisticData: (current: StudyNotes | undefined) => ({
        notes: (current?.notes ?? []).filter((n) => n.id !== id),
        available: current?.available ?? true,
      }),
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
}

/* ───────── Quiz mutations ───────── */

function patchQuiz(current: Quizzes | undefined, id: string, patch: Partial<Quiz>): Quizzes {
  return {
    quizzes: (current?.quizzes ?? []).map((q) => (q.id === id ? { ...q, ...patch } : q)),
    available: current?.available ?? true,
  };
}

/** Files one sitting of a quiz under it, keeping the last QUIZ_ATTEMPTS_MAX. */
export async function addQuizAttemptOptimistic(quiz: Quiz, attempt: QuizAttempt) {
  const optimistic = cleanAttempts([...quiz.attempts, attempt]);
  await mutate(
    KEY.quizzes,
    async (current: Quizzes | undefined) => {
      const attempts = await db.addQuizAttempt(quiz.id, attempt);
      return patchQuiz(current, quiz.id, { attempts });
    },
    {
      optimisticData: (current: Quizzes | undefined) => patchQuiz(current, quiz.id, { attempts: optimistic }),
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
}

export async function deleteQuizOptimistic(id: string) {
  await mutate(
    KEY.quizzes,
    async (current: Quizzes | undefined) => {
      await db.deleteQuiz(id);
      return { quizzes: (current?.quizzes ?? []).filter((q) => q.id !== id), available: true };
    },
    {
      optimisticData: (current: Quizzes | undefined) => ({
        quizzes: (current?.quizzes ?? []).filter((q) => q.id !== id),
        available: current?.available ?? true,
      }),
      rollbackOnError: true,
      populateCache: true,
      revalidate: false,
    },
  );
}

/** Ticks a weak point fixed, or open again, on the spot. */
export async function setWeakPointStatusOptimistic(id: string, status: WeakPointStatus) {
  const fixedAt = status === 'fixed' ? new Date().toISOString() : null;
  const patch = (current: WeakPoints | undefined): WeakPoints => ({
    weakPoints: (current?.weakPoints ?? []).map((w) => (w.id === id ? { ...w, status, fixedAt } : w)),
    available: current?.available ?? true,
  });
  await mutate(
    KEY.weakPoints,
    async (current: WeakPoints | undefined) => {
      await db.setWeakPointStatus(id, status);
      return patch(current);
    },
    { optimisticData: patch, rollbackOnError: true, populateCache: true, revalidate: false },
  );
}

/** Takes a weak point off the books entirely, not just off the open list. */
export async function deleteWeakPointOptimistic(id: string) {
  const without = (current: WeakPoints | undefined): WeakPoints => ({
    weakPoints: (current?.weakPoints ?? []).filter((w) => w.id !== id),
    available: current?.available ?? true,
  });
  await mutate(
    KEY.weakPoints,
    async (current: WeakPoints | undefined) => {
      await db.deleteWeakPoint(id);
      return without(current);
    },
    { optimisticData: without, rollbackOnError: true, populateCache: true, revalidate: false },
  );
}
