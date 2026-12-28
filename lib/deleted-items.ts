/**
 * What is kept when an assistant deletes something for the student, so they
 * can put it back in Settings (supabase/schema.sql, deleted_items). The
 * connector writes the copy (app/api/mcp/delete-tool.ts), the app lists it
 * and puts it back (lib/data/restore-deleted.ts).
 *
 * Courses are not kept: the connector only deletes one with no hours and no
 * marks in it.
 */

export const DELETED_KINDS = ['task', 'study_session', 'note', 'quiz', 'weak_point'] as const;
export type DeletedKind = (typeof DELETED_KINDS)[number];

/** How long a copy can be put back. The migration's trigger uses the same number. */
export const DELETED_KEPT_DAYS = 30;

type Pointer = { table: string; column: string };

/**
 * `needsCourse` is a row that cannot exist without its course. `mayPoint` are links it
 * can lose and still be itself. `pointedAt` are rows elsewhere that the
 * database unlinks when this one goes: a reading's logged hours, say.
 */
export const DELETED_SHAPE: Record<
  DeletedKind,
  { table: string; label: string; needsCourse: boolean; mayPoint: Pointer[]; pointedAt: Pointer[] }
> = {
  task: {
    table: 'tasks',
    label: 'Task',
    needsCourse: true,
    mayPoint: [],
    pointedAt: [
      { table: 'sessions', column: 'task_id' },
      { table: 'notes', column: 'task_id' },
      { table: 'quizzes', column: 'task_id' },
      { table: 'weak_points', column: 'task_id' },
    ],
  },
  study_session: {
    table: 'sessions',
    label: 'Study session',
    needsCourse: true,
    mayPoint: [{ table: 'tasks', column: 'task_id' }],
    pointedAt: [],
  },
  note: {
    table: 'notes',
    label: 'Note',
    needsCourse: false,
    mayPoint: [
      { table: 'courses', column: 'course_id' },
      { table: 'tasks', column: 'task_id' },
    ],
    pointedAt: [{ table: 'quizzes', column: 'note_id' }],
  },
  quiz: {
    table: 'quizzes',
    label: 'Quiz',
    needsCourse: false,
    mayPoint: [
      { table: 'courses', column: 'course_id' },
      { table: 'tasks', column: 'task_id' },
      { table: 'notes', column: 'note_id' },
    ],
    pointedAt: [{ table: 'weak_points', column: 'quiz_id' }],
  },
  weak_point: {
    table: 'weak_points',
    label: 'Weak point',
    needsCourse: true,
    mayPoint: [
      { table: 'tasks', column: 'task_id' },
      { table: 'quizzes', column: 'quiz_id' },
    ],
    pointedAt: [],
  },
};

/** The copy itself: the row as stored, and what the database drops with it. */
export interface DeletedCopy {
  row: Record<string, unknown>;
  /** A session's focus blocks and breaks. */
  segments?: Record<string, unknown>[];
  links?: (Pointer & { ids: string[] })[];
}

/** One line of the list in Settings. */
export interface DeletedItem {
  id: string;
  kind: DeletedKind;
  title: string;
  courseCode: string;
  deletedAt: string;
}

export function isDeletedKind(value: unknown): value is DeletedKind {
  return DELETED_KINDS.includes(value as DeletedKind);
}

export function stillKept(deletedAt: string, now = Date.now()): boolean {
  const at = Date.parse(deletedAt);
  return Number.isFinite(at) && now - at < DELETED_KEPT_DAYS * 86_400_000;
}
