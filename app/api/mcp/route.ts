import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { NextRequest } from 'next/server';
import { readAccessToken } from '@/lib/mcp-auth';
import { MAX_SCORE_OUT_OF, MAX_SESSION_SECONDS, cleanScore } from '@/lib/session-safety';
import {
  SESSION_NOTE_MAX,
  TASK_KINDS,
  TASK_PAGES_MAX,
  TASK_PAGES_MIN,
  TASK_WEIGHT_MAX,
  TASK_WEIGHT_MIN,
  cleanCompletedVia,
  cleanKind,
  cleanPages,
  cleanWeight,
  sanitizeAssessments,
  sanitizeGrading,
} from '@/lib/planner-safety';
import type { Assessment } from '@/lib/data/types';
import { gradeProjection, gradeStanding } from '@/lib/derive';
import { shiftDate, studentDay, weekOf } from '@/lib/student-day';
import { AUTH_OUTAGE, checkResource, isAuthOutage, MCP_SCOPES, mcpSupabase, oauthError, originFor, readStudentSettings, startRead } from './_shared';
import {
  COURSE_NOT_IN_TERM,
  describeFailure,
  idParam,
  NO_COURSES,
  NO_TERM,
  result,
  toolCrashed,
  toolError,
  untilWritten,
  type AuthenticatedToken,
  type McpSupabaseClient,
  type QueryFailure,
} from './_tool-kit';
import { completeAnnotations, limitToGrantedScopes, WRITE_SCOPE } from './scopes';
import { registerCourseTools } from './course-tools';
import { registerNoteTools } from './notes-tools';
import { registerQuizTools } from './quiz-tools';
import { registerWeakPointTools } from './weak-point-tools';
import { registerBriefingTool } from './briefing-tool';
import { registerDeleteTool } from './delete-tool';
import { answerRetiredTools } from './retired-tools';
import { SERVER_INSTRUCTIONS } from './instructions';
import { registerPrompts } from './prompts';
import { endListenAfterAcknowledgement, listenRequestId } from './listen';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Every exchange here is a few database reads and writes. The cap is a
// backstop, not the fix: a stream nobody closes is cut at a minute instead
// of the platform's five (see ./listen.ts for the one that did).
export const maxDuration = 60;

const MAX_TASKS_PER_REQUEST = 20;
// A whole outline in one go: it is one insert, where a change is one per task.
const MAX_TASKS_PER_CREATE = 40;
const MAX_TASKS_PER_READ = 100;
// The same ceilings lib/data/supabase-adapter.ts sanitizeSubtasks enforces on
// the app's own writes, so a task built here and a task built in the sheet
// cannot differ in shape.
const MAX_SUBTASKS_PER_TASK = 50;
const MAX_SUBTASK_TITLE = 300;
const MAX_DESCRIPTION = 5000;
// The same ceilings lib/planner-safety.ts sanitizeAssessments and
// sanitizeGrading enforce on the app's own writes, so a scheme parsed here
// and a scheme typed into the card cannot differ in shape.
const MAX_COMPONENTS = 40;
const MAX_DROP_RULES = 20;
const MAX_GRADING_NOTE = 600;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
// This is deliberately independent of optional app-migration columns. MCP
// must continue to read a student's tasks while a deployment is rolling out
// (or when an existing project has not yet applied a newer schema.sql).
const TaskReadSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  subtasks: z.array(z.object({ id: z.string(), title: z.string(), completed: z.boolean() })),
  due_date: z.string().nullable(),
  priority: z.enum(['high', 'normal']),
  completed: z.boolean(),
  completed_at: z.string().nullable(),
  created_at: z.string(),
  // Always present in the reply, whatever the table has: a project that
  // predates these columns reads every row as a plain, unweighted task,
  // which is exactly what the app shows it as.
  kind: z.enum(TASK_KINDS),
  weight: z.number().min(TASK_WEIGHT_MIN).max(TASK_WEIGHT_MAX).nullable(),
  pages: z.number().int().min(TASK_PAGES_MIN).max(TASK_PAGES_MAX).nullable(),
  course: z.object({ id: z.string(), code: z.string(), name: z.string() }),
});

const TasksReadResponseSchema = z.object({
  schema_version: z.literal('akada.tasks.v1'),
  tasks: z.array(TaskReadSchema),
  meta: z.object({
    include_completed: z.boolean(),
    course_id: z.string().nullable(),
    count: z.number().int(),
    // Present only when a filter narrowed the read, so an older reader of
    // akada.tasks.v1 sees exactly what it always did.
    filters: z
      .object({
        due_after: z.string().nullable(),
        due_before: z.string().nullable(),
        priority: z.enum(['high', 'normal']).nullable(),
        kind: z.enum(TASK_KINDS).nullable(),
      })
      .optional(),
    // Matches before `limit` cut the list, so "showing 10 of 23" can be said.
    matching: z.number().int().optional(),
  }),
  message: z.string().optional(),
});

type TaskRead = z.infer<typeof TaskReadSchema>;

function normalize(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

// Every tool used to collapse a database failure into one generic sentence,
// which is the reason a single broken query took three rounds to diagnose.
// `queryFailed` puts the real cause in the runtime log and a short, safe
// reason in the tool's reply. Never include `details` in the reply: PostgREST
// puts row values in there. Codes, messages and hints are schema-level only.
// The log line here, unlike the tool files', does carry `details`.
function queryFailed(tool: string, step: string, error: QueryFailure, message: string) {
  console.error(`[mcp:${tool}] ${step} failed`, {
    code: error?.code,
    message: error?.message,
    details: error?.details,
    hint: error?.hint,
  });
  const reason = describeFailure(error);
  return toolError(reason ? `${message} (${reason})` : message);
}

async function activeSemesterId(token: AuthenticatedToken, supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken)) {
  return (await readStudentSettings(token, supabase)).semesterId;
}

/** The student's day, off the clock the app stored; UTC where it has not. */
async function studentToday(token: AuthenticatedToken, supabase: McpSupabaseClient) {
  const settings = await readStudentSettings(token, supabase);
  return { settings, day: studentDay({ timeZone: settings.timeZone, dayEndingHour: settings.dayEndingHour }) };
}

/**
 * What a row is and what it is worth, read off a row fetched with `*`.
 *
 * The three columns are additive migrations, so on a project that has not
 * re-run supabase/schema.sql they are simply absent from the row, and the
 * row reads as a plain, unweighted task: the same thing the app shows. Read
 * through the app's own cleaners, so the connector and the screen agree on
 * every value, including a stray 0 pages an older schema allowed.
 */
function readTaskMeasure(row: Record<string, unknown>) {
  return {
    kind: cleanKind(row.kind),
    weight: cleanWeight(row.weight),
    pages: cleanPages(row.pages),
  };
}

function readSubtasks(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as { id?: unknown; title?: unknown; completed?: unknown };
    return typeof row.id === 'string' && typeof row.title === 'string'
      ? [{ id: row.id, title: row.title, completed: Boolean(row.completed) }]
      : [];
  });
}

// The write side of the same document. Callers send plain strings, because a
// model asked for `{ id, title, completed }` invents ids that then have to be
// thrown away: a new task's pieces are always unticked, and the id only has to
// be unique inside one task's array, which is what the sheet's own
// `s-<timestamp>` ids are. The index keeps two pieces written in the same
// millisecond apart. Duplicate titles within one task collapse, the way two
// identical rows on a handwritten list would have been one.
function buildSubtasks(pieces: (string | { title: string; completed?: boolean })[] | undefined) {
  const seen = new Set<string>();
  const stamp = Date.now().toString(36);
  return (pieces ?? []).flatMap((piece, index) => {
    const raw = typeof piece === 'string' ? piece : piece.title;
    const title = raw.trim().replace(/\s+/g, ' ');
    if (!title || seen.has(normalize(title))) return [];
    seen.add(normalize(title));
    const completed = typeof piece === 'string' ? false : Boolean(piece.completed);
    return [{ id: `s-${stamp}-${index}`, title, completed }];
  });
}

// Both write tools that take task ids have to answer the same question first:
// is every one of these a task the signed-in student owns, in the semester
// they are actually studying? Ownership alone is not enough, because a task
// from a past semester is not something a connector should be reaching into.
// Checked by the owning course rather than tasks.semester_id, which is a
// denormalized column an un-migrated project may not have filled yet.
async function loadOwnTasks(
  tool: string,
  token: AuthenticatedToken,
  ids: string[],
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  // The tasks do not depend on the semester, so they are read alongside the
  // settings and courses rather than after them. Failures are still reported
  // in the order the reads were once made in.
  const tasksRead = startRead(
    supabase
      .from('tasks')
      .select('*')
      .eq('user_id', token.userId)
      .in('id', ids),
  );
  const semesterId = await activeSemesterId(token, supabase);
  if (!semesterId) return { ok: false, error: toolError(NO_TERM) } as const;
  const { data: courses, error: coursesError } = await supabase
    .from('courses')
    .select('id, code, name')
    .eq('user_id', token.userId)
    .eq('semester_id', semesterId);
  if (coursesError) return { ok: false, error: queryFailed(tool, 'courses read', coursesError, 'Akada could not load courses.') } as const;
  const { data, error } = await tasksRead;
  if (error) return { ok: false, error: queryFailed(tool, 'tasks read', error, 'Akada could not load those tasks.') } as const;
  const allowed = new Map((courses ?? []).map((course) => [course.id, course]));
  const rows = ((data ?? []) as Record<string, unknown>[]).filter((task) => allowed.has(task.course_id as string));
  const found = new Set(rows.map((task) => String(task.id)));
  const missing = ids.filter((id) => !found.has(id));
  if (missing.length > 0) {
    return { ok: false, error: toolError(`${missing.length === ids.length ? 'No' : 'Not every'} task in that request is in your active Akada semester. Read your tasks again with get_tasks and use the ids it returns.`) } as const;
  }
  return { ok: true, supabase, courses: allowed, tasks: rows } as const;
}

/**
 * One course of the student's, in their active semester, or a refusal.
 *
 * The grading tools address a single course by id, so they need the same
 * ownership check the task tools get from loadOwnTasks but without loading
 * any tasks. `select('*')` because `grading` is an optional migration column:
 * naming it would make every grading call fail outright against a project
 * that has not applied the newer schema.sql, instead of simply reading no
 * scheme.
 */
async function loadOwnCourse(
  tool: string,
  token: AuthenticatedToken,
  courseId: string,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  const semesterId = await activeSemesterId(token, supabase);
  if (!semesterId) return { ok: false, error: toolError(NO_TERM) } as const;
  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .eq('id', courseId)
    .eq('user_id', token.userId)
    .eq('semester_id', semesterId)
    .maybeSingle();
  if (error) return { ok: false, error: queryFailed(tool, 'course lookup', error, 'Akada could not look up that course.') } as const;
  if (!data) {
    return { ok: false, error: toolError(COURSE_NOT_IN_TERM) } as const;
  }
  const row = data as Record<string, unknown>;
  return {
    ok: true,
    supabase,
    course: {
      id: String(row.id),
      code: String(row.code ?? ''),
      name: String(row.name ?? ''),
      assessments: row.assessments,
      grading: row.grading,
    },
  } as const;
}

type GradingRead = {
  basis: 'absolute' | 'relative' | null;
  dropRules: { group: string; keep: number }[];
  pending: {
    assessments: Record<string, unknown>[];
    basis: 'absolute' | 'relative';
    dropRules: { group: string; keep: number }[];
    note: string;
    source: string;
    createdAt: string;
  } | null;
};

/**
 * The grading column, read defensively.
 *
 * Deliberately not importing lib/planner-safety.ts sanitizeGrading: that one
 * is shaped for the app's camelCase model, while this route speaks to the
 * database directly and has to survive the column being absent entirely on a
 * project that has not applied the newer schema.sql.
 */
function readGrading(value: unknown): GradingRead {
  const empty: GradingRead = { basis: null, dropRules: [], pending: null };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return empty;
  const row = value as Record<string, unknown>;
  const basis = row.basis === 'relative' || row.basis === 'absolute' ? row.basis : null;
  const pendingRow =
    row.pending && typeof row.pending === 'object' && !Array.isArray(row.pending)
      ? (row.pending as Record<string, unknown>)
      : null;
  return {
    basis,
    dropRules: readDropRules(row.dropRules),
    pending: pendingRow
      ? {
          assessments: Array.isArray(pendingRow.assessments)
            ? (pendingRow.assessments as Record<string, unknown>[])
            : [],
          basis: pendingRow.basis === 'relative' ? 'relative' : 'absolute',
          dropRules: readDropRules(pendingRow.dropRules),
          note: typeof pendingRow.note === 'string' ? pendingRow.note : '',
          source: typeof pendingRow.source === 'string' ? pendingRow.source : '',
          createdAt: typeof pendingRow.createdAt === 'string' ? pendingRow.createdAt : '',
        }
      : null,
  };
}

function readDropRules(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    const group = typeof row.group === 'string' ? row.group : '';
    const keep = Number(row.keep);
    if (!group || !Number.isFinite(keep)) return [];
    return [{ group, keep: Math.max(1, Math.trunc(keep)) }];
  });
}

/** Assessment rows as the connector states them: snake_case, no ids to guess. */
function readComponents(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    const label = typeof row.label === 'string' ? row.label : '';
    if (!label) return [];
    const weight = Number(row.weight);
    const score = row.score === null || row.score === undefined ? null : Number(row.score);
    const outOf = row.outOf === null || row.outOf === undefined ? null : Number(row.outOf);
    return [
      {
        label,
        weight: Number.isFinite(weight) ? weight : 0,
        group: typeof row.group === 'string' && row.group ? row.group : null,
        // Null until the piece comes back, which is what "not marked yet"
        // means here. A zero would read as a zero the student scored.
        score: Number.isFinite(score as number) ? (score as number) : null,
        out_of: Number.isFinite(outOf as number) ? (outOf as number) : null,
      },
    ];
  });
}

// Due date first with undated tasks last, oldest first inside a date, the
// order the Tasks screen has them in. This
// used to be a two-key PostgREST `order` string plus `limit`, which made the
// MCP request shape diverge from the app's proven task read for no gain.
// A hundred rows sort in microseconds; keep the query boring.
function byDueDate(a: TaskRead, b: TaskRead) {
  if (a.due_date !== b.due_date) {
    if (!a.due_date) return 1;
    if (!b.due_date) return -1;
    return a.due_date < b.due_date ? -1 : 1;
  }
  if (a.created_at === b.created_at) return 0;
  return a.created_at < b.created_at ? -1 : 1;
}

// Split out of `get_weekly_stats`'s registration so a test can call it
// directly with an injected `supabase` double instead of driving the whole
// MCP wire protocol.
export async function getWeeklyStats(
  token: AuthenticatedToken,
  { week_offset, course_id }: { week_offset: number; course_id?: string },
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const { settings, day } = await studentToday(token, supabase);
    const semesterId = settings.semesterId;
    if (!semesterId) return result({ courses: [], message: NO_TERM });
    // Monday-first, the same week the app's own weekBounds draws, and on the
    // student's own day, so a number read here at 1am on a Monday and a
    // number read on the Stats screen agree.
    const { from, to } = weekOf(day.today, week_offset);

    // Both reads start alongside the courses, which they do not depend on; a
    // failed courses read is still the one reported first.
    const sessionsAndTasks = startRead(Promise.all([
      supabase
        .from('sessions')
        // `*` rather than a column list so a project that has not re-run
        // supabase/schema.sql, and therefore has no break_seconds, still
        // answers instead of failing the whole week.
        .select('*')
        .eq('user_id', token.userId)
        .eq('semester_id', semesterId)
        .gte('date', from)
        .lte('date', to),
      // Same reasoning as sessions above: `pages` (like `description` and
      // `subtasks` in get_tasks) is an additive migration column, and a
      // named list breaks the whole query with 42703 outright on a project
      // that predates it. `*` just returns what exists.
      supabase
        .from('tasks')
        .select('*')
        .eq('user_id', token.userId)
        .eq('semester_id', semesterId)
        .eq('completed', true),
    ]));

    const { data: courses, error: coursesError } = await supabase
      .from('courses')
      .select('id, code, name, weekly_goal_hours')
      .eq('user_id', token.userId)
      .eq('semester_id', semesterId)
      .order('code');
    if (coursesError) return queryFailed('get_weekly_stats', 'courses read', coursesError, 'Akada could not load courses.');
    if (course_id && !(courses ?? []).some((course) => course.id === course_id)) {
      return toolError(COURSE_NOT_IN_TERM);
    }

    const [{ data: sessions, error: sessionsError }, { data: tasks, error: tasksError }] = await sessionsAndTasks;
    const readError = sessionsError ?? tasksError;
    if (readError) {
      return queryFailed('get_weekly_stats', sessionsError ? 'sessions read' : 'tasks read', readError, 'Akada could not load that week.');
    }

    const scoped = (sessions ?? []).filter((session) => !course_id || session.course_id === course_id);
    const secondsByCourse = new Map<string, number>();
    const breakSecondsByCourse = new Map<string, number>();
    scoped.forEach((session) => {
      secondsByCourse.set(session.course_id, (secondsByCourse.get(session.course_id) ?? 0) + Number(session.duration_seconds ?? 0));
      breakSecondsByCourse.set(
        session.course_id,
        (breakSecondsByCourse.get(session.course_id) ?? 0) + Number(session.break_seconds ?? 0),
      );
    });

    const closed = (tasks ?? []).filter((task) => {
      // Skipped is off the list without being done, here as in Stats.
      if (cleanCompletedVia(task.completed_via) === 'skip') return false;
      // The day the tick fell on for the student, not in UTC: a reading
      // finished at 1am on a Monday belongs to the week the app puts it in.
      const at = typeof task.completed_at === 'string' ? new Date(task.completed_at) : null;
      const on = at && !Number.isNaN(at.getTime()) ? day.dayOf(at) : '';
      if (on < from || on > to) return false;
      return !course_id || task.course_id === course_id;
    });

    const perCourse = (courses ?? [])
      .filter((course) => !course_id || course.id === course_id)
      .map((course) => {
        const seconds = secondsByCourse.get(course.id) ?? 0;
        const restSeconds = breakSecondsByCourse.get(course.id) ?? 0;
        const goalHours = Number(course.weekly_goal_hours);
        return {
          id: course.id,
          code: course.code,
          name: course.name,
          hours_logged: Math.round((seconds / 3600) * 100) / 100,
          // Rest, beside the hours and never inside them. A goal is met
          // on time worked, so this never moves `goal_met`.
          break_hours: Math.round((restSeconds / 3600) * 100) / 100,
          weekly_study_goal_hours: goalHours,
          goal_met: goalHours > 0 ? seconds >= goalHours * 3600 : null,
        };
      });

    return result({
      week: { from, to, offset: week_offset },
      courses: perCourse,
      totals: {
        hours_logged: Math.round((scoped.reduce((sum, session) => sum + Number(session.duration_seconds ?? 0), 0) / 3600) * 100) / 100,
        break_hours: Math.round((scoped.reduce((sum, session) => sum + Number(session.break_seconds ?? 0), 0) / 3600) * 100) / 100,
        session_count: scoped.length,
        tasks_completed: closed.length,
      },
      tasks_completed: closed.map((task) => ({ title: task.title, course_id: task.course_id })),
    });
  } catch (cause) {
    return toolCrashed('get_weekly_stats', cause);
  }
}

const KIND_HELP = 'exam: any midterm, final, quiz or test. reading: something to read. task: everything else.';

const CreateTasksInput = z.object({
  course_id: idParam(),
  tasks: z.array(z.object({
    title: z.string().trim().min(1).max(160),
    due_date: z.string().regex(DATE, 'Use YYYY-MM-DD.').nullable().optional(),
    priority: z.enum(['high', 'normal']).default('normal'),
    description: z.string().trim().max(MAX_DESCRIPTION).optional(),
    subtasks: z.array(z.string().trim().min(1).max(MAX_SUBTASK_TITLE)).max(MAX_SUBTASKS_PER_TASK).optional(),
    kind: z.enum(TASK_KINDS).default('task').describe(KIND_HELP),
    weight: z.number().min(TASK_WEIGHT_MIN).max(TASK_WEIGHT_MAX).optional().describe('Percent of the course grade.'),
    pages: z.number().int().min(TASK_PAGES_MIN).max(TASK_PAGES_MAX).optional().describe('Length of a reading.'),
  })).min(1).max(MAX_TASKS_PER_CREATE),
});

const CREATE_TASKS_DESCRIPTION = 'Add tasks, readings and exams to one course. Dates, weights and page counts are the ones the student or their outline states; anything not stated is left out, not estimated. `kind` matters: Akada counts down to exams and times readings by `pages`. `subtasks` are the steps of one piece of work. A task with the same title and date as one already there is skipped, finished or not, and `already_done` lists the finished ones; the same title on another date is a new task. `same_day_exams` lists exams just added on a day this course already had one: ask the student if they are the same, and delete the extra. Finished work that is already on the list is ticked with complete_tasks instead.';

// Split out of `create_tasks`'s registration for the same reason
// getWeeklyStats is: so a test can drive it against an in-memory double of
// an un-migrated table, which is the case that has broken in production
// before and the one every optional column here has to survive.
export async function createTasks(
  token: AuthenticatedToken,
  { course_id, tasks }: z.infer<typeof CreateTasksInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const semesterId = await activeSemesterId(token, supabase);
    if (!semesterId) return toolError(NO_TERM);
    const { data: course, error: courseError } = await supabase
      .from('courses')
      .select('id, code, name')
      .eq('id', course_id)
      .eq('user_id', token.userId)
      .eq('semester_id', semesterId)
      .maybeSingle();
    // A missing row and a failed query are different problems. Only the
    // second one has a cause worth reporting.
    if (courseError) return queryFailed('create_tasks', 'course lookup', courseError, 'Akada could not look up that course.');
    if (!course) return toolError(COURSE_NOT_IN_TERM);

    const { data: existing, error: existingError } = await supabase
      .from('tasks')
      // `*` so that `kind` cannot fail the read on a schema without it.
      .select('*')
      .eq('course_id', course.id)
      .eq('user_id', token.userId);
    if (existingError) return queryFailed('create_tasks', 'duplicate check', existingError, 'Akada could not check your existing tasks.');

    // Finished ones count too: an outline sent again mid-term must not bring
    // back everything already ticked. Same title, same date, so next week's
    // quiz of the same name is still a new task.
    const existingKeys = new Map<string, boolean>();
    for (const task of existing ?? []) {
      const key = `${normalize(task.title)}|${task.due_date ?? ''}`;
      existingKeys.set(key, Boolean(task.completed) && existingKeys.get(key) !== false);
    }
    // "econ midterm" typed by hand and "Midterm" off the outline are one exam
    // under two names. Whether they are is the student's to say, so it is
    // added and pointed out, never dropped.
    const examOn = new Map<string, string>();
    for (const task of existing ?? []) {
      if (task.kind === 'exam' && task.due_date && !task.completed) examOn.set(String(task.due_date), String(task.title));
    }
    const alreadyDone: { title: string; due_date: string | null }[] = [];
    const seen = new Set<string>();
    const toInsert = tasks.flatMap((task) => {
      const title = task.title.trim().replace(/\s+/g, ' ');
      const dueDate = task.due_date ?? null;
      const taskKey = `${normalize(title)}|${dueDate ?? ''}`;
      if (seen.has(taskKey)) return [];
      seen.add(taskKey);
      if (existingKeys.has(taskKey)) {
        if (existingKeys.get(taskKey)) alreadyDone.push({ title, due_date: dueDate });
        return [];
      }
      return [{
        user_id: token.userId,
        course_id: course.id,
        title,
        due_date: dueDate,
        priority: task.priority,
        description: (task.description ?? '').trim(),
        subtasks: buildSubtasks(task.subtasks),
        kind: task.kind,
        weight: task.weight ?? null,
        pages: task.pages ?? null,
      }];
    });
    const sameDay = toInsert.flatMap((row) => {
      const already = row.kind === 'exam' && row.due_date ? examOn.get(row.due_date) : undefined;
      return already ? [{ title: row.title, already_on_list: already, due_date: row.due_date }] : [];
    });
    const sameDayNote = sameDay.length === 0
      ? null
      : 'This course already had an exam on the same day (see same_day_exams). Ask the student if it is the same exam, and if so delete one with delete_items.';
    const doneNote = alreadyDone.length === 0
      ? null
      : `${alreadyDone.length === 1 ? 'One is' : `${alreadyDone.length} are`} already finished or skipped in Akada (see already_done), so ${alreadyDone.length === 1 ? 'it was' : 'they were'} not added again. If the student has it to do again, add it with its new date, or put the finished one back with complete_tasks and completed: false.`;
    // `description`, `subtasks`, `kind`, `weight` and `pages` are all
    // additive columns, so naming one is what would break an insert on a
    // project whose schema.sql predates it. Drop a key from every row
    // when nothing in the request uses it, and a deployment mid-rollout
    // keeps creating plain tasks exactly as before; only a request that
    // genuinely needs the column hits the error that says so. Uniformly
    // present or uniformly absent across the batch, never mixed:
    // PostgREST writes NULL for a key some rows omit, and `description`,
    // `subtasks` and `kind` are all `not null`.
    if (toInsert.length === 0) {
      return result({
        course: { id: course.id, code: course.code, name: course.name },
        created: [],
        skipped: tasks.length,
        ...(doneNote ? { already_done: alreadyDone } : {}),
        message: ['Every task already exists in Akada.', doneNote].filter(Boolean).join(' '),
      });
    }
    const withNotes = toInsert.some((row) => row.description.length > 0);
    const withSubtasks = toInsert.some((row) => row.subtasks.length > 0);
    const withKind = toInsert.some((row) => row.kind !== 'task');
    const withWeight = toInsert.some((row) => row.weight !== null);
    const withPages = toInsert.some((row) => row.pages !== null);
    // One insert stamps every row with the same instant, which left undated
    // readings in no order at all: week five's chapter could come up before
    // week one's. A millisecond apart keeps the order the outline gave.
    const filedAt = Date.now();
    const rowsToInsert = toInsert.map(({ description, subtasks, kind, weight, pages, ...task }, index) => ({
      ...task,
      created_at: new Date(filedAt + index).toISOString(),
      ...(withNotes ? { description } : {}),
      ...(withSubtasks ? { subtasks } : {}),
      ...(withKind ? { kind } : {}),
      ...(withWeight ? { weight } : {}),
      ...(withPages ? { pages } : {}),
    }));
    const { data: created, error: insertError } = await supabase
      .from('tasks')
      .insert(rowsToInsert)
      // `*` rather than a column list for the same reason get_tasks reads
      // that way: `subtasks` is only there once schema.sql has been re-run,
      // and naming it in the returning clause would fail the whole insert
      // on a project that has not.
      .select('*');
    if (insertError) return queryFailed('create_tasks', 'insert', insertError, 'Akada could not save those tasks.');
    return result({
      course: { id: course.id, code: course.code, name: course.name },
      created: ((created ?? []) as Record<string, unknown>[]).map((task) => ({
        id: String(task.id),
        title: String(task.title ?? ''),
        due_date: (task.due_date as string | null) ?? null,
        priority: task.priority === 'high' ? ('high' as const) : ('normal' as const),
        description: typeof task.description === 'string' ? task.description : '',
        subtasks: readSubtasks(task.subtasks),
        ...readTaskMeasure(task),
      })),
      skipped: tasks.length - toInsert.length,
      ...(doneNote ? { already_done: alreadyDone } : {}),
      ...(sameDayNote ? { same_day_exams: sameDay } : {}),
      ...(doneNote || sameDayNote ? { message: [doneNote, sameDayNote].filter(Boolean).join(' ') } : {}),
    });
  } catch (cause) {
    return toolCrashed('create_tasks', cause);
  }
}

// Loose for `completed`, which complete_tasks does now: no longer offered here,
// and still a tick from a chat that learnt it before.
const UpdateTasksInput = z.object({
  tasks: z.array(z.looseObject({
    task_id: idParam(),
    title: z.string().trim().min(1).max(160).optional(),
    due_date: z.string().regex(DATE, 'Use YYYY-MM-DD.').nullable().optional(),
    priority: z.enum(['high', 'normal']).optional(),
    description: z.string().trim().max(MAX_DESCRIPTION).optional(),
    subtasks: z.array(z.object({
      title: z.string().trim().min(1).max(MAX_SUBTASK_TITLE),
      completed: z.boolean().default(false),
    })).max(MAX_SUBTASKS_PER_TASK).optional(),
    kind: z.enum(TASK_KINDS).optional().describe(KIND_HELP),
    weight: z.number().min(TASK_WEIGHT_MIN).max(TASK_WEIGHT_MAX).nullable().optional(),
    pages: z.number().int().min(TASK_PAGES_MIN).max(TASK_PAGES_MAX).nullable().optional(),
  })).min(1).max(MAX_TASKS_PER_REQUEST),
});

const CompleteTasksInput = z.object({
  task_ids: z.array(idParam()).min(1).max(MAX_TASKS_PER_REQUEST),
  completed: z.boolean().default(true),
});

/**
 * What a tick or an untick writes to a row, or nothing when the row already
 * says so: ticking last week's reading a second time must not move it into
 * this week. A skipped task was never done, so ticking it is a real change,
 * and it takes the skip off. `completed_via` is named only where the project
 * has the column, which a row read with `*` shows.
 */
function tickPatch(row: Record<string, unknown>, completed: boolean): Record<string, unknown> {
  const skipped = cleanCompletedVia(row.completed_via) === 'skip';
  if (Boolean(row.completed) === completed && !(completed && skipped)) return {};
  return {
    completed,
    completed_at: completed ? new Date().toISOString() : null,
    ...('completed_via' in row ? { completed_via: null } : {}),
  };
}

// Split out like createTasks, so a test can drive them against a double.
export async function updateTasks(
  token: AuthenticatedToken,
  { tasks }: z.infer<typeof UpdateTasksInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const ids = [...new Set(tasks.map((task) => task.task_id))];
    const owned = await loadOwnTasks('update_tasks', token, ids, supabase);
    if (!owned.ok) return owned.error;
    const rows = new Map(owned.tasks.map((task) => [String(task.id), task]));

    // One statement per task, because each carries a different patch, and
    // in request order so a reply reads the way the request was written.
    // Twenty round-trips at worst, which is the same ceiling create_tasks
    // already accepts for a syllabus.
    const updated: Record<string, unknown>[] = [];
    for (const task of tasks) {
      const patch: Record<string, unknown> = {};
      if (task.title !== undefined) patch.title = task.title.trim().replace(/\s+/g, ' ');
      if (task.due_date !== undefined) patch.due_date = task.due_date;
      if (task.priority !== undefined) patch.priority = task.priority;
      if (task.description !== undefined) patch.description = task.description;
      if (task.subtasks !== undefined) patch.subtasks = buildSubtasks(task.subtasks);
      // Written here rather than left to the app, so a task ticked off
      // through the connector still lands on the right day in Stats.
      const row = rows.get(task.task_id)!;
      const ticked = typeof task.completed === 'boolean' ? task.completed : undefined;
      if (ticked !== undefined) Object.assign(patch, tickPatch(row, ticked));
      // Only ever named when asked for, so a request that changes a due
      // date still runs against a project that has not added these.
      if (task.kind !== undefined) patch.kind = task.kind;
      if (task.weight !== undefined) patch.weight = task.weight;
      if (task.pages !== undefined) patch.pages = task.pages;
      if (Object.keys(patch).length === 0) {
        // Asked for a tick that is already there: nothing to write, and done.
        if (ticked !== undefined) updated.push(row);
        continue;
      }
      const { data, error } = await owned.supabase
        .from('tasks')
        .update(patch)
        .eq('id', task.task_id)
        .eq('user_id', token.userId)
        .select('*')
        .maybeSingle();
      if (error) return queryFailed('update_tasks', 'task update', error, 'Akada could not change that task.');
      if (data) {
        updated.push(data as Record<string, unknown>);
        rows.set(task.task_id, data as Record<string, unknown>);
      }
    }
    if (updated.length === 0) return toolError('That request named no change to make. Include at least one field to change on a task.');
    return result({
      updated: updated.map((task) => {
        const course = owned.courses.get(task.course_id as string);
        return {
          id: String(task.id),
          title: String(task.title ?? ''),
          due_date: (task.due_date as string | null) ?? null,
          priority: task.priority === 'high' ? ('high' as const) : ('normal' as const),
          description: typeof task.description === 'string' ? task.description : '',
          subtasks: readSubtasks(task.subtasks),
          completed: Boolean(task.completed),
          ...readTaskMeasure(task),
          course: course ? { id: course.id, code: course.code, name: course.name } : null,
        };
      }),
    });
  } catch (cause) {
    return toolCrashed('update_tasks', cause);
  }
}

export async function completeTasks(
  token: AuthenticatedToken,
  { task_ids, completed }: z.infer<typeof CompleteTasksInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const ids = [...new Set(task_ids)];
    const owned = await loadOwnTasks('complete_tasks', token, ids, supabase);
    if (!owned.ok) return owned.error;
    const rows = new Map(owned.tasks.map((task) => [String(task.id), task]));
    // Only the rows this changes, and they all take the same patch.
    const changing = ids.filter((id) => Object.keys(tickPatch(rows.get(id)!, completed)).length > 0);
    if (changing.length > 0) {
      const { data, error } = await owned.supabase
        .from('tasks')
        .update(tickPatch(rows.get(changing[0])!, completed))
        .in('id', changing)
        .eq('user_id', token.userId)
        .select('*');
      if (error) return queryFailed('complete_tasks', 'tasks update', error, 'Akada could not change those tasks.');
      for (const row of (data ?? []) as Record<string, unknown>[]) rows.set(String(row.id), row);
    }
    const same = ids.length - changing.length;
    return result({
      completed,
      tasks: ids.map((id) => {
        const task = rows.get(id)!;
        const course = owned.courses.get(task.course_id as string);
        return {
          id: String(task.id),
          title: String(task.title ?? ''),
          due_date: (task.due_date as string | null) ?? null,
          completed: Boolean(task.completed),
          completed_at: (task.completed_at as string | null) ?? null,
          course: course ? { id: course.id, code: course.code, name: course.name } : null,
        };
      }),
      ...(same > 0 ? { message: `${same} of them ${same === 1 ? 'was' : 'were'} already ${completed ? 'done' : 'open'} and ${same === 1 ? 'was' : 'were'} left as ${same === 1 ? 'it was' : 'they were'}.` } : {}),
    });
  } catch (cause) {
    return toolCrashed('complete_tasks', cause);
  }
}

const LogStudySessionInput = z.object({
  course_id: idParam(),
  duration_minutes: z.number().int().min(1).max(Math.floor(MAX_SESSION_SECONDS / 60)),
  date: z.string().regex(DATE, 'Use YYYY-MM-DD.').optional(),
  task_id: idParam().optional(),
  note: z.string().trim().max(SESSION_NOTE_MAX).optional().describe('What the session covered.'),
  break_minutes: z.number().int().min(0).max(Math.floor(MAX_SESSION_SECONDS / 60)).optional(),
  // Taken loosely and checked by cleanScore below, so a score that does
  // not add up costs the score and never the sitting it came with.
  score: z.union([z.number(), z.string().max(20)]).optional(),
  score_out_of: z.union([z.number(), z.string().max(20)]).optional(),
  second_session: z.boolean().optional().describe('true only when the student did two sessions that are the same in every detail.'),
});

/** How long after a session is logged the same one again is read as the same call sent twice. */
const REPEAT_LOG_MS = 10 * 60 * 1000;

const LOG_STUDY_SESSION_DESCRIPTION =
  'Record study time that did not run on Akada’s timer. `duration_minutes` is focus only, as the student reports it, with breaks in `break_minutes`. `date` defaults to the student’s today. `score` and `score_out_of` are for a practice paper they marked. A session on the timer (current_session in get_briefing) is logged by the app itself. The same session sent again within ten minutes is not logged twice, unless `second_session` says the student really did two.';

/** A logged session as the tools that write one answer with it. */
function sessionOut(row: Record<string, unknown>, course: { id: string; code: string; name: string }) {
  const practice = cleanScore(row.score, row.score_out_of);
  return {
    id: String(row.id ?? ''),
    date: (row.date as string | null) ?? null,
    duration_minutes: Math.round(Number(row.duration_seconds ?? 0) / 60),
    duration_seconds: Number(row.duration_seconds ?? 0),
    break_minutes: Math.round(Number(row.break_seconds ?? 0) / 60),
    ...(practice ? { score: practice.score, score_out_of: practice.outOf } : {}),
    note: typeof row.note === 'string' ? row.note : '',
    task_id: (row.task_id as string | null) ?? null,
    course: { id: course.id, code: course.code, name: course.name },
  };
}

// Split out like createTasks, so a test can drive it against a double: this
// is the one write whose whole job is not to lose the hours, whatever comes
// with them.
export async function logStudySession(
  token: AuthenticatedToken,
  { course_id, duration_minutes, date, task_id, note, break_minutes, score, score_out_of, second_session }: z.infer<typeof LogStudySessionInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const practice = cleanScore(score, score_out_of);
    const scoreRefused = (score !== undefined || score_out_of !== undefined) && !practice;
    const { settings, day } = await studentToday(token, supabase);
    const semesterId = settings.semesterId;
    if (!semesterId) return toolError(NO_TERM);
    const { data: course, error: courseError } = await supabase
      .from('courses')
      .select('id, code, name')
      .eq('id', course_id)
      .eq('user_id', token.userId)
      .eq('semester_id', semesterId)
      .maybeSingle();
    if (courseError) return queryFailed('log_study_session', 'course lookup', courseError, 'Akada could not look up that course.');
    if (!course) return toolError(COURSE_NOT_IN_TERM);

    // A task from another course would be accepted by the database and
    // then read back as time spent on the wrong thing, because
    // sessions.task_id is only `on delete set null` and nothing ties the
    // pair together. Checked here rather than trusted.
    if (task_id) {
      const owned = await loadOwnTasks('log_study_session', token, [task_id], supabase);
      if (!owned.ok) return owned.error;
      const task = owned.tasks[0];
      if (String(task.course_id) !== course.id) {
        return toolError('That task belongs to a different course. Log the session against the task’s own course, or leave task_id out.');
      }
    }

    const row = {
      user_id: token.userId,
      course_id: course.id,
      task_id: task_id ?? null,
      // The student's day off the clock the app stored, not the server's
      // UTC one, so a sitting logged at 1am lands where the app would put
      // it. Their own date still wins whenever they give one.
      date: date ?? day.today,
      duration_seconds: duration_minutes * 60,
      note: note ?? '',
      // Left out entirely when there were none, so the insert still
      // runs against a project that has not re-run supabase/schema.sql.
      // Rest is never added into duration_seconds: the weekly goal and
      // the run both read that column and would inflate together.
      ...(break_minutes ? { break_seconds: break_minutes * 60 } : {}),
    };
    // A call sent again because its answer never arrived would log the hours
    // twice. The same session in every detail, minutes after the first, is
    // answered with the one already there, and the answer says how to log a
    // second that really happened. A check that cannot be made never costs
    // the hours: they are logged.
    if (!second_session) {
      const { data: recent, error: recentError } = await supabase
        .from('sessions')
        .select('*')
        .eq('user_id', token.userId)
        .eq('course_id', course.id)
        .eq('date', row.date)
        .eq('duration_seconds', row.duration_seconds)
        .gte('created_at', new Date(Date.now() - REPEAT_LOG_MS).toISOString());
      if (recentError) console.error('[mcp:log_study_session] repeat check failed', { code: recentError.code, message: recentError.message });
      const twin = ((recent ?? []) as Record<string, unknown>[]).find((held) => {
        const heldScore = cleanScore(held.score, held.score_out_of);
        // A project with no score columns kept the session without its score.
        const sameScore = 'score' in held
          ? heldScore?.score === practice?.score && heldScore?.outOf === practice?.outOf
          : true;
        return (held.task_id ?? null) === row.task_id && (held.note ?? '') === row.note &&
          Number(held.break_seconds ?? 0) === (break_minutes ?? 0) * 60 && sameScore;
      });
      if (twin) {
        return result({
          session: sessionOut(twin, course),
          already_logged: true,
          message: 'This same session was logged a few minutes ago, so it was not logged again. If the student really did a second one just like it, send it again with second_session: true.',
        });
      }
    }
    // The semester_id column is filled by schema.sql's
    // sessions_set_semester_id trigger, exactly as the app's own
    // addSession relies on. `*` for the same reason as everywhere else
    // here: an un-migrated project still answers.
    const insert = (values: Record<string, unknown>) => supabase.from('sessions').insert(values).select('*');
    // A practice paper's score, named only when there is one for the same
    // reason; and where the project has no columns for it yet, the sitting
    // is logged without it rather than not at all, and the reply says so.
    let { data: session, error: insertError } = await insert(
      practice ? { ...row, score: practice.score, score_out_of: practice.outOf } : row,
    );
    let scoreDropped = false;
    // A missing column (PGRST204, 42703), or the score check refusing
    // the pair (23514): each aborts the insert whole, so writing it again
    // without the score cannot write the sitting twice.
    if (insertError && practice && ['PGRST204', '42703', '23514'].includes(insertError.code ?? '')) {
      ({ data: session, error: insertError } = await insert(row));
      scoreDropped = !insertError;
    }
    if (insertError) return queryFailed('log_study_session', 'insert', insertError, 'Akada could not save that study session.');
    const saved = ((session ?? []) as Record<string, unknown>[])[0] ?? {};
    return result({
      session: sessionOut(saved, course),
      ...(scoreRefused
        ? { message: `The sitting is logged, but its score was not kept: a score needs both halves, \`score\` and \`score_out_of\`, as numbers, out of more than 0 and at most ${MAX_SCORE_OUT_OF}, and cannot be more than it was out of.` }
        : scoreDropped
          ? { message: 'The sitting is logged, but its score was not kept: this Akada project needs the latest supabase/schema.sql run once before it can store practice scores.' }
          : {}),
    });
  } catch (cause) {
    return toolCrashed('log_study_session', cause);
  }
}

const UpdateStudySessionInput = z.object({
  session_id: idParam(),
  // The same ceiling log_study_session takes, so a note fixed here and a
  // note written with the sitting cannot differ in shape. Empty clears it.
  note: z.string().trim().max(SESSION_NOTE_MAX),
});

const UPDATE_STUDY_SESSION_DESCRIPTION =
  'Rewrite the note on a logged study session. `note` replaces the old one. Wrong minutes, date or course are fixed by deleting the session with delete_items and logging it again.';

// Split out like logStudySession, so a test can drive it against a double.
// Ownership is the same two-step check loadOwnTasks makes for tasks: the row
// has to be the student's own, and its course has to be in their active
// semester. The update then repeats the user_id filter rather than trusting
// the read.
export async function updateStudySession(
  token: AuthenticatedToken,
  { session_id, note }: z.infer<typeof UpdateStudySessionInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const semesterId = await activeSemesterId(token, supabase);
    if (!semesterId) return toolError(NO_TERM);
    const notFound = toolError('That study session is not in your active Akada semester. Find it again with list_study_sessions.');
    // `*` for the same reason as everywhere else here: an un-migrated
    // project still answers.
    const { data: existing, error: sessionError } = await supabase
      .from('sessions')
      .select('*')
      .eq('id', session_id)
      .eq('user_id', token.userId)
      .maybeSingle();
    if (sessionError) return queryFailed('update_study_session', 'session lookup', sessionError, 'Akada could not look up that study session.');
    if (!existing) return notFound;
    const { data: course, error: courseError } = await supabase
      .from('courses')
      .select('id, code, name')
      .eq('id', String(existing.course_id ?? ''))
      .eq('user_id', token.userId)
      .eq('semester_id', semesterId)
      .maybeSingle();
    if (courseError) return queryFailed('update_study_session', 'course lookup', courseError, 'Akada could not look up that session’s course.');
    if (!course) return notFound;

    const { data: saved, error: updateError } = await supabase
      .from('sessions')
      .update({ note })
      .eq('id', session_id)
      .eq('user_id', token.userId)
      .select('*')
      .maybeSingle();
    if (updateError) return queryFailed('update_study_session', 'session update', updateError, 'Akada could not change that study session.');
    // Row-level security hides a row it will not let this student write, so
    // an update that touched nothing is the same refusal, never a quiet
    // success.
    if (!saved) return notFound;
    const row = saved as Record<string, unknown>;
    return result({
      session: sessionOut(row, course),
      message: note ? 'The session’s note is changed.' : 'The session’s note is cleared.',
    });
  } catch (cause) {
    return toolCrashed('update_study_session', cause);
  }
}

// ---- Grades ----
// Every number comes off the accepted scheme only, through the app's own
// sanitizers and gradeStanding, so a number said in chat is the number the
// course card draws. A pending proposal is only ever shown, never counted.

const ONE_DECIMAL = (value: number) => Math.round(value * 10) / 10;

/**
 * One component by what the student called it. Exact label first, then a
 * label that contains what was said ("final" for "Final exam"), and anything
 * that still matches more than one is sent back rather than guessed, because
 * a mark written against the wrong quiz is worse than no mark.
 */
function matchComponent(rows: Assessment[], said: string) {
  const needle = normalize(said);
  const exact = rows.filter((row) => normalize(row.label) === needle);
  const hits = exact.length > 0 ? exact : rows.filter((row) => normalize(row.label).includes(needle));
  if (hits.length === 1) return { ok: true, row: hits[0] } as const;
  const labels = (hits.length > 1 ? hits : rows).map((row) => `"${row.label}"`).join(', ');
  return {
    ok: false,
    message:
      hits.length > 1
        ? `"${said}" matches more than one component (${labels}). Use the exact label.`
        : `No component is called "${said}". The components are ${labels}.`,
  } as const;
}

function standingSummary(standing: ReturnType<typeof gradeStanding>) {
  const { total, marked, earned, unmarked } = standing;
  return {
    basis: standing.basis,
    total_weight: ONE_DECIMAL(total),
    marked_weight: ONE_DECIMAL(marked),
    unmarked_weight: ONE_DECIMAL(unmarked),
    // Out of what has been marked, the way the course card reads it: a
    // student 30% of the way in with 24 points has 80%, not 24%.
    percent_so_far: marked > 0 ? ONE_DECIMAL((earned / marked) * 100) : null,
    // Out of the whole course: what is already banked whatever happens next.
    secured_percent: total > 0 ? ONE_DECIMAL((earned / total) * 100) : null,
    dropped: standing.rows.filter((row) => standing.struck.includes(row.id)).map((row) => row.label),
  };
}

function noSchemeYet(code: string, pending: boolean) {
  return toolError(
    pending
      ? `${code} has a proposed grading scheme the student has not accepted yet. They need to accept it on the course page in Akada first.`
      : `${code} has no grading scheme in Akada yet. Set one with set_grading_scheme from the course outline, or the student can add the components on the course page.`,
  );
}

const RecordGradeInput = z.object({
  course_id: idParam(),
  grades: z
    .array(
      z.object({
        component: z
          .string()
          .trim()
          .min(1)
          .max(120)
          .describe('The component’s label as get_grades returns it, e.g. "Quiz 3" or "Midterm".'),
        score: z.number().nullable().describe('What the student got. null clears a mark entered by mistake.'),
        out_of: z
          .number()
          .optional()
          .describe('What it was marked out of, 20 for 17/20. Leave it out to keep what the component already holds.'),
      }),
    )
    .min(1)
    .max(MAX_COMPONENTS),
});

const RECORD_GRADE_DESCRIPTION =
  'Write marks the student got back into a course’s accepted grading scheme, e.g. 17 out of 20 on Quiz 3. Component labels come from get_grades. For "85%" send 85 out of 100. `score: null` clears a mark.';

// Split out like logStudySession, so a test can drive it against a double.
export async function recordGrade(
  token: AuthenticatedToken,
  input: z.infer<typeof RecordGradeInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  return untilWritten(
    () => writeGrades(token, input, supabase),
    'The marks on that course kept changing while these were being saved, so none of these were written. Send them again, all in one call.',
  );
}

/**
 * The longest the marks as read may be, encoded, to go in the write's own
 * filter. They travel in the URL, which starts being refused around 8,000
 * characters. About thirty components fit; a longer scheme is written without
 * the check, as every scheme used to be.
 */
const MAX_GUARD_LENGTH = 7000;

/** One try at record_grade: null when the scheme was written to in between. */
async function writeGrades(
  token: AuthenticatedToken,
  { course_id, grades }: z.infer<typeof RecordGradeInput>,
  supabase: McpSupabaseClient,
) {
  try {
    const owned = await loadOwnCourse('record_grade', token, course_id, supabase);
    if (!owned.ok) return owned.error;
    const { course } = owned;
    const rows = sanitizeAssessments(course.assessments);
    if (rows.length === 0) return noSchemeYet(course.code, Boolean(readGrading(course.grading).pending));

    // Resolve and check everything first, so a bad mark halfway down the
    // list never leaves the first half written.
    const marks = new Map<string, { score: number | null; outOf: number | null }>();
    for (const grade of grades) {
      const match = matchComponent(rows, grade.component);
      if (!match.ok) return toolError(match.message);
      if (marks.has(match.row.id)) return toolError(`"${match.row.label}" is named twice in that request. Send each component once.`);
      if (grade.score === null) {
        marks.set(match.row.id, { score: null, outOf: match.row.outOf });
        continue;
      }
      const clean = cleanScore(grade.score, grade.out_of ?? match.row.outOf ?? 100);
      if (!clean) {
        return toolError(
          `${grade.score} out of ${grade.out_of ?? match.row.outOf ?? 100} on "${match.row.label}" does not add up. A score is from 0 up to what it was marked out of. Nothing was written.`,
        );
      }
      marks.set(match.row.id, { score: clean.score, outOf: clean.outOf });
    }

    // Written back onto the stored rows rather than the sanitized copies, so
    // nothing the app keeps on a row that this route does not know about is
    // lost on the way through.
    const stored = Array.isArray(course.assessments) ? (course.assessments as Record<string, unknown>[]) : [];
    const assessments = stored.map((row) => {
      const mark = row && typeof row === 'object' ? marks.get(String(row.id ?? '')) : undefined;
      return mark ? { ...row, score: mark.score, outOf: mark.outOf } : row;
    });
    let write = supabase
      .from('courses')
      .update({ assessments })
      .eq('id', course.id)
      .eq('user_id', token.userId);
    // Every mark in the course is one column, so two calls at once would each
    // write back the other's as unmarked. A course has no "last changed" to
    // check, so the marks themselves are: written only if they are still the
    // ones read above.
    const before = JSON.stringify(course.assessments);
    if (encodeURIComponent(before).length <= MAX_GUARD_LENGTH) write = write.eq('assessments', before);
    const { data: written, error } = await write.select('id');
    if (error) return queryFailed('record_grade', 'assessments write', error, 'Akada could not save those marks.');
    if (!written?.length) return null;

    const standing = gradeStanding({ assessments: sanitizeAssessments(assessments), grading: sanitizeGrading(course.grading) });
    const summary = standingSummary(standing);
    return result({
      course: { id: course.id, code: course.code, name: course.name },
      recorded: rows
        .filter((row) => marks.has(row.id))
        .map((row) => ({ component: row.label, score: marks.get(row.id)!.score, out_of: marks.get(row.id)!.outOf })),
      components: readComponents(assessments),
      standing: summary,
      message:
        summary.percent_so_far === null
          ? `Saved. Nothing in ${course.code} is marked yet.`
          : `Saved. ${course.code} stands at ${summary.percent_so_far}% on the ${summary.marked_weight}% marked so far.` +
            (standing.basis === 'relative' ? ` ${course.code} is marked against the class, so that is a position rather than a grade.` : ''),
    });
  } catch (cause) {
    return toolCrashed('record_grade', cause);
  }
}

const GetGradesInput = z.object({
  course_id: idParam(),
  target_percent: z
    .number()
    .min(0)
    .max(100)
    .optional()
    .describe('The course mark they are aiming for.'),
  solve_for: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .optional()
    .describe('One unmarked component, e.g. "Final". Needs target_percent.'),
  assume_percent: z
    .number()
    .min(0)
    .max(100)
    .optional()
    .describe('With solve_for: how the other unmarked components go. Defaults to the average so far.'),
});

const GET_GRADES_DESCRIPTION =
  'Read how one course is graded and where the student stands: each component’s weight and mark, drop rules, the lowest and highest final percentage still possible, and any grading proposal waiting to be accepted. With `target_percent` it works out the average still needed; with `solve_for` too, what one component needs, e.g. "what do I need on the final". Akada stores percentages, not letters, so a letter grade needs the cutoff from the outline or the student.';

export async function getGrades(
  token: AuthenticatedToken,
  { course_id, target_percent, solve_for, assume_percent }: z.infer<typeof GetGradesInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    if (solve_for && target_percent === undefined) {
      return toolError('solve_for needs a target_percent to solve toward. Ask the student what mark they are aiming for.');
    }
    const owned = await loadOwnCourse('get_grades', token, course_id, supabase);
    if (!owned.ok) return owned.error;
    const { course } = owned;
    const assessments = sanitizeAssessments(course.assessments);
    const { basis, dropRules, pending } = readGrading(course.grading);
    // How it is graded has an answer before anything is accepted; what is
    // needed does not.
    if (assessments.length === 0 && target_percent !== undefined) return noSchemeYet(course.code, Boolean(pending));
    const grading = sanitizeGrading(course.grading);

    let solveFor: Assessment | undefined;
    if (solve_for) {
      const match = matchComponent(assessments, solve_for);
      if (!match.ok) return toolError(match.message);
      solveFor = match.row;
      if (solveFor.score !== null && solveFor.outOf) {
        return toolError(`"${solveFor.label}" is already marked (${solveFor.score}/${solveFor.outOf}), so there is nothing to solve for. Pick a component that has not come back.`);
      }
    }

    const projection = gradeProjection(
      { assessments, grading },
      { target: target_percent, solveFor: solveFor?.id, assume: assume_percent === undefined ? undefined : assume_percent / 100 },
    );
    if (solveFor && !projection.outstanding.some((row) => row.id === solveFor.id)) {
      return toolError(`"${solveFor.label}" is not being counted right now because of a drop rule, so no mark on it moves the course. Solve for another component.`);
    }

    const percent = (fraction: number | null) => (fraction === null ? null : ONE_DECIMAL(fraction * 100));
    const summary = standingSummary(projection.standing);
    const lines: string[] = [];
    if (pending) {
      lines.push(`A proposed scheme is waiting for the student to accept it on the ${course.code} page. Nothing is worked out from it until they do.`);
    } else if (assessments.length === 0) {
      lines.push(`${course.code} has no grading scheme in Akada yet. set_grading_scheme proposes one from the outline.`);
    }
    if (projection.target) {
      const { status, neededAverage } = projection.target;
      lines.push(
        status === 'secured'
          ? `${target_percent}% is already banked in ${course.code}, whatever the rest brings.`
          : status === 'out_of_reach'
            ? `${target_percent}% is out of reach in ${course.code}: even full marks on everything left comes to ${ONE_DECIMAL(projection.ceiling ?? 0)}%.`
            : `${course.code} needs an average of ${percent(neededAverage)}% across the ${summary.unmarked_weight}% still unmarked to reach ${target_percent}%.`,
      );
    }
    if (projection.solved) {
      const { piece, needed, status, assume } = projection.solved;
      const neededPercent = percent(needed) ?? 0;
      lines.push(
        status === 'secured'
          ? `With the rest at ${percent(assume)}%, ${target_percent}% is reached whatever "${piece.label}" goes like.`
          : status === 'out_of_reach'
            ? `With the rest at ${percent(assume)}%, "${piece.label}" would need ${neededPercent}%, which cannot happen.`
            : `With the rest at ${percent(assume)}%, "${piece.label}" needs ${neededPercent}%` +
              (piece.outOf ? `, ${ONE_DECIMAL((neededPercent / 100) * piece.outOf)} out of ${piece.outOf}.` : '.'),
      );
    }
    if (projection.standing.basis === 'relative') {
      lines.push(`${course.code} is marked against the class, so these are positions rather than grades.`);
    }

    return result({
      schema_version: 'akada.grades.v1',
      course: { id: course.id, code: course.code, name: course.name },
      accepted: {
        components: readComponents(course.assessments),
        basis: basis ?? 'absolute',
        drop_rules: dropRules,
      },
      pending: pending
        ? {
            components: readComponents(pending.assessments),
            basis: pending.basis,
            drop_rules: pending.dropRules,
            note: pending.note,
            source: pending.source,
            created_at: pending.createdAt,
          }
        : null,
      standing: summary,
      floor_percent: projection.floor === null ? null : ONE_DECIMAL(projection.floor),
      ceiling_percent: projection.ceiling === null ? null : ONE_DECIMAL(projection.ceiling),
      outstanding: projection.outstanding.map((row) => ({
        component: row.label,
        weight: row.weight,
        out_of: row.outOf,
        group: row.group ?? null,
      })),
      target: projection.target
        ? {
            percent: projection.target.percent,
            needed_average_percent: percent(projection.target.neededAverage),
            status: projection.target.status,
          }
        : null,
      solve_for: projection.solved
        ? {
            component: projection.solved.piece.label,
            weight: projection.solved.piece.weight,
            out_of: projection.solved.piece.outOf,
            assumed_percent_on_the_rest: percent(projection.solved.assume),
            needed_percent: percent(projection.solved.needed),
            needed_score:
              projection.solved.needed === null || !projection.solved.piece.outOf
                ? null
                : ONE_DECIMAL(projection.solved.needed * projection.solved.piece.outOf),
            status: projection.solved.status,
          }
        : null,
      message: lines.join(' ') || undefined,
    });
  } catch (cause) {
    return toolCrashed('get_grades', cause);
  }
}

// ---- Study session history ----

const MAX_SESSIONS_PER_READ = 200;

const ListStudySessionsInput = z.object({
  course_id: idParam().optional(),
  from: z.string().regex(DATE, 'Use YYYY-MM-DD.').optional(),
  to: z.string().regex(DATE, 'Use YYYY-MM-DD.').optional().describe('This day included.'),
  limit: z.number().int().min(1).max(MAX_SESSIONS_PER_READ).default(50),
  cursor: z.string().max(500).optional().describe('`next_cursor` from the previous page, with the same filters.'),
});

const LIST_STUDY_SESSIONS_DESCRIPTION =
  'List logged study sessions, newest first: id, date, minutes, note and course. For "what did I study last week", "when did I last do econ", and to find a session to fix or delete. For totals against goals use get_weekly_stats.';

// The order a page is cut in, newest first. created_at and id break ties
// between sittings on the same day, so the cursor always lands on one row.
type SessionPosition = { date: string; created_at: string; id: string };

function sessionPosition(row: Record<string, unknown>): SessionPosition {
  return { date: String(row.date ?? ''), created_at: String(row.created_at ?? ''), id: String(row.id ?? '') };
}

function newerFirst(a: SessionPosition, b: SessionPosition) {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  if (a.created_at !== b.created_at) return a.created_at < b.created_at ? 1 : -1;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

// Keyset rather than an offset, so a sitting logged while the student pages
// back does not shift every later page by one.
function encodeSessionCursor(position: SessionPosition) {
  return Buffer.from(JSON.stringify([position.date, position.created_at, position.id])).toString('base64url');
}

function decodeSessionCursor(cursor: string): SessionPosition | null {
  try {
    const value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    if (!Array.isArray(value) || value.length !== 3 || !value.every((part) => typeof part === 'string')) return null;
    return { date: value[0], created_at: value[1], id: value[2] };
  } catch {
    return null;
  }
}

export async function listStudySessions(
  token: AuthenticatedToken,
  { course_id, from, to, limit, cursor }: z.infer<typeof ListStudySessionsInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    if (from && to && from > to) {
      return toolError(`from (${from}) is later than to (${to}), so nothing could match. Swap them.`);
    }
    const after = cursor ? decodeSessionCursor(cursor) : null;
    if (cursor && !after) return toolError('That cursor is not one list_study_sessions gave out. Leave it out to start from the newest session.');
    const semesterId = await activeSemesterId(token, supabase);
    if (!semesterId) return result({ sessions: [], meta: { total: 0, count: 0 }, message: NO_TERM });

    // `*` for the same reason as everywhere else here: an un-migrated project
    // still answers. Scoped by user and semester; ordering
    // and paging happen below so the total and the cursor come from one read.
    // Started alongside the courses read, which it does not depend on.
    let query = supabase
      .from('sessions')
      .select('*')
      .eq('user_id', token.userId)
      .eq('semester_id', semesterId);
    if (course_id) query = query.eq('course_id', course_id);
    if (from) query = query.gte('date', from);
    if (to) query = query.lte('date', to);
    const sessionsRead = startRead(query);

    const { data: courses, error: coursesError } = await supabase
      .from('courses')
      .select('id, code, name')
      .eq('user_id', token.userId)
      .eq('semester_id', semesterId);
    if (coursesError) return queryFailed('list_study_sessions', 'courses read', coursesError, 'Akada could not load courses.');
    const byId = new Map((courses ?? []).map((course) => [course.id as string, course]));
    if (course_id && !byId.has(course_id)) return toolError(COURSE_NOT_IN_TERM);

    const { data, error } = await sessionsRead;
    if (error) return queryFailed('list_study_sessions', 'sessions read', error, 'Akada could not load study sessions.');

    const matched = ((data ?? []) as Record<string, unknown>[])
      .filter((row) => byId.has(row.course_id as string))
      .sort((a, b) => newerFirst(sessionPosition(a), sessionPosition(b)));
    const remaining = after ? matched.filter((row) => newerFirst(sessionPosition(row), after) > 0) : matched;
    const page = remaining.slice(0, limit);
    const more = remaining.length > page.length;

    return result({
      sessions: page.map((row) => {
        const course = byId.get(row.course_id as string)!;
        return {
          id: String(row.id ?? ''),
          date: (row.date as string | null) ?? null,
          duration_seconds: Number(row.duration_seconds ?? 0),
          note: typeof row.note === 'string' ? row.note : '',
          course: { id: course.id, code: course.code, name: course.name },
        };
      }),
      meta: {
        total: matched.length,
        count: page.length,
        course_id: course_id ?? null,
        from: from ?? null,
        to: to ?? null,
      },
      ...(more ? { next_cursor: encodeSessionCursor(sessionPosition(page[page.length - 1])) } : {}),
    });
  } catch (cause) {
    return toolCrashed('list_study_sessions', cause);
  }
}

/**
 * Who the connector says it is on initialize. The icons are the app's own
 * (public/icon.svg and the PNGs scripts/build-icons.mjs makes from it), so
 * Claude shows the same bookmark the home screen does. Icon URLs have to be
 * absolute; without a site URL there is nothing to point at, so the server
 * introduces itself by name alone rather than failing to start.
 */
function serverInfo() {
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  if (!site) return { name: 'Akada', version: '1.1.0' };
  return {
    name: 'Akada',
    title: 'Akada',
    version: '1.1.0',
    description: 'Study planner: courses, tasks, study sessions, marks, notes and quizzes.',
    websiteUrl: site,
    icons: [
      { src: `${site}/icon.svg`, mimeType: 'image/svg+xml', sizes: ['any'] },
      { src: `${site}/icon-192.png`, mimeType: 'image/png', sizes: ['192x192'] },
      { src: `${site}/icon-512.png`, mimeType: 'image/png', sizes: ['512x512'] },
    ],
  };
}

export function createServer(token: AuthenticatedToken) {
  const scopes = token.scope.split(/\s+/).filter(Boolean);
  const server = answerRetiredTools(completeAnnotations(
    limitToGrantedScopes(
      new McpServer(serverInfo(), { instructions: SERVER_INSTRUCTIONS }),
      scopes,
    ),
  ));

  // First, so it is the first thing a client lists.
  registerBriefingTool(server, token);
  registerCourseTools(server, token);

  server.registerTool(
    'get_tasks',
    {
      title: 'Read Akada tasks',
      description: 'Read the student’s tasks, readings and exams this term, soonest due first, with the ids that update_tasks, complete_tasks and delete_items take. Narrow by course, kind, priority, or due dates (both ends included; undated tasks are left out when a date is given). For "when are my midterms", "what is due this week", "how much reading is left in POL".',
      inputSchema: z.object({
        course_id: idParam().optional(),
        include_completed: z.boolean().default(false),
        due_after: z.string().regex(DATE, 'Use YYYY-MM-DD.').optional(),
        due_before: z.string().regex(DATE, 'Use YYYY-MM-DD.').optional(),
        priority: z.enum(['high', 'normal']).optional(),
        kind: z.enum(TASK_KINDS).optional(),
        limit: z.number().int().min(1).max(MAX_TASKS_PER_READ).default(MAX_TASKS_PER_READ),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ course_id, include_completed, due_after, due_before, priority, kind, limit }) => {
      try {
        if (due_after && due_before && due_after > due_before) {
          return toolError(`due_after (${due_after}) is later than due_before (${due_before}), so nothing could match. Swap them.`);
        }
        const filtered = Boolean(due_after || due_before || priority || kind);
        const semesterId = await activeSemesterId(token);
        if (!semesterId) return result(TasksReadResponseSchema.parse({
          schema_version: 'akada.tasks.v1', tasks: [], meta: { include_completed, course_id: course_id ?? null, count: 0 }, message: NO_TERM,
        }));
        const supabase = mcpSupabase(token.supabaseAccessToken);
        // Deliberately the same request shape the app itself uses
        // (lib/data/supabase-adapter.ts listTasks): `select('*')` scoped by
        // user and semester, no PostgREST ordering, no limit. Two earlier
        // attempts at a cleverer query failed in production and could not be
        // told apart, because a named column list breaks outright on a
        // project whose schema.sql predates that column, while `*` simply
        // returns what exists. Sorting and capping happen below. Started
        // alongside the courses read, which it does not depend on.
        let query = supabase
          .from('tasks')
          .select('*')
          .eq('user_id', token.userId)
          .eq('semester_id', semesterId);
        if (course_id) query = query.eq('course_id', course_id);
        if (!include_completed) query = query.eq('completed', false);
        const tasksRead = startRead(query);
        const { data: courses, error: courseError } = await supabase
          .from('courses')
          .select('id, code, name')
          .eq('user_id', token.userId)
          .eq('semester_id', semesterId);
        if (courseError) return queryFailed('get_tasks', 'courses read', courseError, 'Akada could not load courses.');
        const allowed = new Map((courses ?? []).map((course) => [course.id, course]));
        if (course_id && !allowed.has(course_id)) return toolError(COURSE_NOT_IN_TERM);
        const { data, error } = await tasksRead;
        if (error) return queryFailed('get_tasks', 'tasks read', error, 'Akada could not load tasks.');
        const rows = (data ?? []) as Record<string, unknown>[];
        const tasks: TaskRead[] = rows
          .flatMap((task) => {
            const course = allowed.get(task.course_id as string);
            if (!course) return [];
            return [{
              id: String(task.id),
              title: String(task.title ?? ''),
              // `description` and `subtasks` are additive columns. Reading
              // with `*` means an un-migrated project yields undefined here
              // instead of failing the whole tool.
              description: typeof task.description === 'string' ? task.description : '',
              subtasks: readSubtasks(task.subtasks),
              due_date: (task.due_date as string | null) ?? null,
              priority: task.priority === 'high' ? ('high' as const) : ('normal' as const),
              completed: Boolean(task.completed),
              completed_at: (task.completed_at as string | null) ?? null,
              created_at: String(task.created_at),
              ...readTaskMeasure(task),
              course: { id: course.id, code: course.code, name: course.name },
            }];
          })
          // Filtered here rather than in the query, for the reason above:
          // `kind` is an additive column, and the request stays the app's.
          .filter((task) =>
            (!due_after || (task.due_date !== null && task.due_date >= due_after)) &&
            (!due_before || (task.due_date !== null && task.due_date <= due_before)) &&
            (!priority || task.priority === priority) &&
            (!kind || task.kind === kind))
          .sort(byDueDate);
        const shown = tasks.slice(0, limit);
        return result(TasksReadResponseSchema.parse({
          schema_version: 'akada.tasks.v1',
          tasks: shown,
          meta: {
            include_completed,
            course_id: course_id ?? null,
            count: shown.length,
            ...(filtered
              ? { filters: { due_after: due_after ?? null, due_before: due_before ?? null, priority: priority ?? null, kind: kind ?? null } }
              : {}),
            ...(tasks.length > shown.length ? { matching: tasks.length } : {}),
          },
          ...((courses ?? []).length === 0 ? { message: NO_COURSES } : {}),
        }));
      } catch (cause) {
        return toolCrashed('get_tasks', cause);
      }
    },
  );

  server.registerTool(
    'create_tasks',
    {
      title: 'Add study tasks to Akada',
      description: CREATE_TASKS_DESCRIPTION,
      inputSchema: CreateTasksInput,
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    async (input) => createTasks(token, input),
  );

  server.registerTool(
    'update_tasks',
    {
      title: 'Change study tasks in Akada',
      description: 'Change tasks already in Akada: title, date, kind, weight, pages, priority, notes or steps. Only the fields given change; null clears a date, weight or page count. `description` and `subtasks` replace what is there, so carry over what stays.',
      inputSchema: UpdateTasksInput,
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    async (input) => updateTasks(token, input),
  );

  server.registerTool(
    'complete_tasks',
    {
      title: 'Tick Akada tasks off',
      description: 'Tick tasks off as done, or put them back with `completed: false`. For work the student says is finished.',
      inputSchema: CompleteTasksInput,
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    async (input) => completeTasks(token, input),
  );

  server.registerTool(
    'log_study_session',
    {
      title: 'Log study time in Akada',
      description: LOG_STUDY_SESSION_DESCRIPTION,
      inputSchema: LogStudySessionInput,
      annotations: { destructiveHint: false, idempotentHint: false },
    },
    async (input) => logStudySession(token, input),
  );

  server.registerTool(
    'update_study_session',
    {
      title: 'Fix a study session’s note in Akada',
      description: UPDATE_STUDY_SESSION_DESCRIPTION,
      inputSchema: UpdateStudySessionInput,
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    async (input) => updateStudySession(token, input),
  );

  server.registerTool(
    'get_weekly_stats',
    {
      title: 'Read an Akada study week',
      description: 'Read one week’s focus hours per course against its goal, break time and tasks ticked off. `week_offset` 0 is this week, -1 last week.',
      inputSchema: z.object({
        week_offset: z.number().int().min(-12).max(0).default(0),
        course_id: idParam().optional(),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ week_offset, course_id }) => getWeeklyStats(token, { week_offset, course_id }),
  );

  server.registerTool(
    'get_focus_pattern',
    {
      title: 'Read Akada study habits',
      description: 'Read the student’s study habits from timed sessions: the hours of the day they work, how long their blocks run, whether they finish the block they set, and how long their breaks run over. For "when do I focus best" and "are my breaks too long". For hours against goals use get_weekly_stats.',
      inputSchema: z.object({
        days: z.number().int().min(1).max(180).default(28),
        course_id: idParam().optional(),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ days, course_id }) => {
      try {
        const supabase = mcpSupabase(token.supabaseAccessToken);
        const { settings, day } = await studentToday(token, supabase);
        const semesterId = settings.semesterId;
        if (!semesterId) return toolError(NO_TERM);
        // Hours of the student's day, off their stored zone. Only the zone: the late night cutoff moves which date a
        // sitting counts on, not what the clock on the wall said.
        const utc_offset_minutes = day.zoneOffsetMinutes ?? 0;

        const to = day.today;
        const from = shiftDate(to, -(days - 1));
        const window = { from, to, days };

        let sessionQuery = supabase
          .from('sessions')
          // `*` for the same reason as everywhere else here: a project that
          // has not re-run supabase/schema.sql has no break_seconds and
          // should still answer.
          .select('*')
          .eq('user_id', token.userId)
          .eq('semester_id', semesterId)
          .gte('date', from)
          .lte('date', to)
          .order('date', { ascending: false })
          // A term of daily study is a few hundred rows; the cap is here so
          // one pathological account cannot turn this into an unbounded read.
          .limit(500);
        if (course_id) sessionQuery = sessionQuery.eq('course_id', course_id);

        const [{ data: sessions, error: sessionsError }, { data: courses, error: coursesError }] =
          await Promise.all([
            sessionQuery,
            supabase
              .from('courses')
              .select('id, code, name')
              .eq('user_id', token.userId)
              .eq('semester_id', semesterId),
          ]);
        const readError = sessionsError ?? coursesError;
        if (readError) {
          return queryFailed('get_focus_pattern', sessionsError ? 'sessions read' : 'courses read', readError, 'Akada could not load that window.');
        }
        if (course_id && !(courses ?? []).some((course) => course.id === course_id)) {
          return toolError(COURSE_NOT_IN_TERM);
        }

        const rows = (sessions ?? []) as Record<string, unknown>[];
        const focusSeconds = rows.reduce((sum, row) => sum + Number(row.duration_seconds ?? 0), 0);
        const restSeconds = rows.reduce((sum, row) => sum + Number(row.break_seconds ?? 0), 0);
        const totals = {
          sittings: rows.length,
          focus_hours: Math.round((focusSeconds / 3600) * 100) / 100,
          break_hours: Math.round((restSeconds / 3600) * 100) / 100,
          break_share_of_sitting:
            focusSeconds + restSeconds > 0
              ? Math.round((restSeconds / (focusSeconds + restSeconds)) * 1000) / 1000
              : 0,
        };
        if (rows.length === 0) {
          return result({ window, totals, message: 'No study sessions in that window.' });
        }

        const courseOf = new Map(rows.map((row) => [String(row.id), String(row.course_id ?? '')]));
        const dateOf = new Map(rows.map((row) => [String(row.id), String(row.date ?? '')]));
        const codeOf = new Map((courses ?? []).map((course) => [course.id, course.code]));

        const { data: segmentRows, error: segmentsError } = await supabase
          .from('session_segments')
          // `*` rather than a column list, so a project that ran the first
          // version of the schema script and therefore has no `note` column
          // still answers instead of failing the whole call.
          .select('*')
          .eq('user_id', token.userId)
          .in('session_id', [...courseOf.keys()])
          .order('ordinal', { ascending: true });
        if (segmentsError) {
          // Where a project that has not re-run supabase/schema.sql lands:
          // the table is not there. The totals above are still real, so they
          // are returned rather than failing the call outright.
          return result({
            window,
            totals,
            message:
              'Akada is not recording the shape of sittings on this project yet. Run the latest supabase/schema.sql once; sittings timed after that will be broken down here.',
          });
        }

        interface SegmentRow {
          session_id: string;
          kind: string;
          ordinal: number;
          started_at: string;
          seconds: number;
          target_seconds: number | null;
          note?: string | null;
        }
        const segments = (segmentRows ?? []) as SegmentRow[];

        const blocks: number[] = [];
        const breaks: number[] = [];
        const overruns: number[] = [];
        const openers: number[] = [];
        const blocksPerSitting: number[] = [];
        const perCourse = new Map<string, { blocks: number[]; breaks: number[] }>();
        const hourFocus = new Array<number>(24).fill(0);
        const hourBreak = new Array<number>(24).fill(0);
        let blocksWithTarget = 0;
        let blocksFinished = 0;
        let breaksWithTarget = 0;
        let breaksRunOver = 0;

        const chains = new Map<string, SegmentRow[]>();
        for (const segment of segments) {
          const chain = chains.get(segment.session_id) ?? [];
          chain.push(segment);
          chains.set(segment.session_id, chain);
        }

        for (const [sessionId, chain] of chains) {
          chain.sort((a, b) => a.ordinal - b.ordinal);
          const courseKey = courseOf.get(sessionId) ?? '';
          const bucket = perCourse.get(courseKey) ?? { blocks: [], breaks: [] };
          let restedYet = false;
          let blockCount = 0;

          for (const segment of chain) {
            const seconds = Math.max(0, Number(segment.seconds ?? 0));
            const target = Number(segment.target_seconds);
            const hasTarget = Number.isFinite(target) && target > 0;
            // Shifted into the student's own day before it is bucketed; an
            // hourly breakdown in UTC answers a question nobody asked.
            const at = new Date(segment.started_at);
            const hour = Number.isNaN(at.getTime())
              ? null
              : (((at.getUTCHours() * 60 + at.getUTCMinutes() + utc_offset_minutes) / 60) % 24 + 24) % 24;

            if (segment.kind === 'break') {
              breaks.push(seconds);
              bucket.breaks.push(seconds);
              if (hour !== null) hourBreak[Math.floor(hour)] += seconds;
              if (hasTarget) {
                breaksWithTarget += 1;
                overruns.push(seconds - target);
                if (seconds > target) breaksRunOver += 1;
              }
              restedYet = true;
              continue;
            }

            blocks.push(seconds);
            bucket.blocks.push(seconds);
            blockCount += 1;
            if (hour !== null) hourFocus[Math.floor(hour)] += seconds;
            // How long the student goes before reaching for the first break,
            // which is the number the whole feature exists to surface.
            if (!restedYet) openers.push(seconds);
            if (hasTarget) {
              blocksWithTarget += 1;
              if (seconds >= target) blocksFinished += 1;
            }
          }

          if (blockCount > 0) blocksPerSitting.push(blockCount);
          perCourse.set(courseKey, bucket);
        }

        const minutes = (seconds: number) => Math.round((seconds / 60) * 10) / 10;
        const mean = (values: number[]) =>
          values.length ? minutes(values.reduce((a, b) => a + b, 0) / values.length) : 0;
        const median = (values: number[]) => {
          if (values.length === 0) return 0;
          const sorted = [...values].sort((a, b) => a - b);
          const mid = Math.floor(sorted.length / 2);
          return minutes(
            sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2,
          );
        };
        const rate = (part: number, whole: number) =>
          whole > 0 ? Math.round((part / whole) * 1000) / 1000 : null;

        // What the blocks actually covered, written on the break after each
        // one. The aggregates above say the shape of a sitting; these say
        // what was in it, which is what makes "the afternoons where the
        // breaks ran long were all the same chapter" answerable at all.
        const recentSittings = [...chains.entries()]
          .map(([sessionId, chain]) => ({
            date: dateOf.get(sessionId) ?? '',
            course: codeOf.get(courseOf.get(sessionId) ?? '') ?? '',
            blocks: chain
              .filter(
                (segment) =>
                  segment.kind === 'focus' && String(segment.note ?? '').trim() !== '',
              )
              .map((segment) => ({
                minutes: minutes(segment.seconds),
                covered: String(segment.note ?? '').trim(),
              })),
          }))
          .filter((sitting) => sitting.blocks.length > 0)
          .sort((a, b) => b.date.localeCompare(a.date))
          // Newest first and capped: this is context for a question, not an
          // export of the term.
          .slice(0, 20);

        return result({
          window,
          totals,
          sittings_with_a_recorded_shape: chains.size,
          blocks: {
            count: blocks.length,
            avg_minutes: mean(blocks),
            median_minutes: median(blocks),
            longest_minutes: blocks.length ? minutes(Math.max(...blocks)) : 0,
            // Only blocks that were armed with a length can be said to have
            // been finished or cut short; an open sitting has no such claim.
            with_a_set_length: blocksWithTarget,
            ran_to_the_end: blocksFinished,
            completion_rate: rate(blocksFinished, blocksWithTarget),
          },
          breaks: {
            count: breaks.length,
            avg_minutes: mean(breaks),
            median_minutes: median(breaks),
            longest_minutes: breaks.length ? minutes(Math.max(...breaks)) : 0,
            with_a_set_length: breaksWithTarget,
            ran_over: breaksRunOver,
            overrun_rate: rate(breaksRunOver, breaksWithTarget),
            // Negative means breaks are typically cut short. This is the pair
            // a break total on its own can never give you.
            avg_overrun_minutes: mean(overruns),
          },
          rhythm: {
            avg_focus_before_first_break_minutes: mean(openers),
            avg_blocks_per_sitting:
              blocksPerSitting.length
                ? Math.round(
                    (blocksPerSitting.reduce((a, b) => a + b, 0) / blocksPerSitting.length) * 10,
                  ) / 10
                : 0,
            focus_to_break_ratio:
              restSeconds > 0 ? Math.round((focusSeconds / restSeconds) * 100) / 100 : null,
          },
          by_hour: hourFocus
            .map((seconds, hour) => ({
              hour,
              focus_minutes: minutes(seconds),
              break_minutes: minutes(hourBreak[hour]),
            }))
            .filter((row) => row.focus_minutes > 0 || row.break_minutes > 0),
          by_hour_offset_minutes: utc_offset_minutes,
          // Only sittings where at least one block was written about, newest
          // first. The last block of a sitting has no break after it and so
          // is never here; the session's own note covers it.
          recent_sittings: recentSittings,
          by_course: [...perCourse.entries()]
            .filter(([id]) => id !== '')
            .map(([id, bucket]) => ({
              id,
              code: codeOf.get(id) ?? '',
              blocks: bucket.blocks.length,
              avg_block_minutes: mean(bucket.blocks),
              breaks: bucket.breaks.length,
              avg_break_minutes: mean(bucket.breaks),
            }))
            .sort((a, b) => b.blocks - a.blocks),
        });
      } catch (cause) {
        return toolCrashed('get_focus_pattern', cause);
      }
    },
  );

  server.registerTool(
    'get_grades',
    {
      title: 'Read a course’s grading and marks',
      description: GET_GRADES_DESCRIPTION,
      inputSchema: GetGradesInput,
      annotations: { readOnlyHint: true },
    },
    async (input) => getGrades(token, input),
  );

  server.registerTool(
    'set_grading_scheme',
    {
      title: 'Propose how an Akada course is graded',
      description:
        'Propose a course’s grading scheme, read from the outline the student gave. It lands as a proposal on the course page and counts only once the student accepts it there; it never overwrites an accepted scheme. Give every graded component and its percentage. For "best 5 of 7 papers, 30%", send seven components of 6 each in one `group`, with a drop rule keeping 5, so that what counts adds to 100. When it replaces an accepted scheme, marks move across by label, so labels stay as they are.',
      inputSchema: z.object({
        course_id: idParam(),
        components: z
          .array(
            z.object({
              label: z.string().trim().min(1).max(120),
              weight: z.number().min(0).max(100),
              group: z
                .string()
                .trim()
                .min(1)
                .max(80)
                .optional()
                .describe('Items that share a drop rule share a group, e.g. "quizzes" on all seven quizzes.'),
            }),
          )
          .min(1)
          .max(MAX_COMPONENTS),
        basis: z
          .enum(['absolute', 'relative'])
          .describe('absolute: fixed scale. relative: curved against the class. If the outline does not say, absolute, and say so in `note`.'),
        drop_rules: z
          .array(
            z.object({
              group: z.string().trim().min(1).max(80),
              keep: z.number().int().min(1).describe('How many of the group count, e.g. 6 for "best 6 of 7".'),
            }),
          )
          .max(MAX_DROP_RULES)
          .default([]),
        note: z
          .string()
          .trim()
          .max(MAX_GRADING_NOTE)
          .default('')
          .describe('What the outline left unclear. Shown to the student.'),
        source: z
          .string()
          .trim()
          .max(200)
          .default('')
          .describe('The outline’s file name.'),
      }),
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    async ({ course_id, components, basis, drop_rules, note, source }) => {
      try {
        const owned = await loadOwnCourse('set_grading_scheme', token, course_id);
        if (!owned.ok) return owned.error;
        const { course, supabase } = owned;

        // A rule naming a group no component is in silently does nothing, and
        // the student would have no way to see why their "best 6 of 7" was
        // ignored. Say so rather than writing it.
        const groups = new Set(components.flatMap((c) => (c.group ? [c.group] : [])));
        const orphan = drop_rules.find((rule) => !groups.has(rule.group));
        if (orphan) {
          return toolError(
            `No component is in the group "${orphan.group}", so that drop rule would do nothing. Give every item the rule covers that same group, then call this again.`,
          );
        }
        const tooFew = drop_rules.find(
          (rule) => rule.keep > components.filter((c) => c.group === rule.group).length,
        );
        if (tooFew) {
          const size = components.filter((c) => c.group === tooFew.group).length;
          return toolError(
            `The group "${tooFew.group}" keeps ${tooFew.keep} items but only ${size} are in it. Check the outline and call this again.`,
          );
        }

        const stamp = Date.now().toString(36);
        const pending = {
          assessments: components.map((component, index) => ({
            // Ids are generated here rather than asked of the model, which
            // would invent colliding ones. Accepting keeps these, so a score
            // later typed against a row stays with that row.
            id: `a-${stamp}-${index}`,
            label: component.label,
            weight: component.weight,
            score: null,
            outOf: 100,
            ...(component.group ? { group: component.group } : {}),
          })),
          basis,
          dropRules: drop_rules.map((rule) => ({ group: rule.group, keep: rule.keep })),
          source,
          note,
          createdAt: new Date().toISOString(),
        };

        // Read-modify-write on one jsonb column: the accepted basis and rules
        // live in the same object and have to survive a proposal being
        // written beside them.
        const existing = readGrading(course.grading);
        const grading: Record<string, unknown> = { pending };
        if (existing.basis) grading.basis = existing.basis;
        if (existing.dropRules.length > 0) grading.dropRules = existing.dropRules;

        const { error } = await supabase
          .from('courses')
          .update({ grading })
          .eq('id', course.id)
          .eq('user_id', token.userId);
        if (error) return queryFailed('set_grading_scheme', 'grading write', error, 'Akada could not save that grading scheme.');

        // What counts once drop rules apply, the same total the course card
        // shows: seven 6% papers keeping five are 30, not 42, and summing the
        // raw rows sent a false "not 100%" back to the student.
        const total = gradeStanding({
          assessments: sanitizeAssessments(pending.assessments),
          grading: { dropRules: pending.dropRules },
        }).total;
        const rounded = Math.round(total * 100) / 100;
        return result({
          proposed: true,
          course: { id: course.id, code: course.code, name: course.name },
          components: readComponents(pending.assessments),
          basis,
          drop_rules: pending.dropRules,
          total_weight: rounded,
          message:
            `Proposed a grading scheme for ${course.code}. It is not live yet: the student has to open ${course.code} in Akada and accept it before anything is projected from it.` +
            (Math.abs(total - 100) > 0.01
              ? ` The weights come to ${rounded}%, not 100%. Tell the student, in case the outline was read wrong.`
              : ''),
        });
      } catch (cause) {
        return toolCrashed('set_grading_scheme', cause);
      }
    },
  );

  server.registerTool(
    'record_grade',
    {
      title: 'Record marks in Akada',
      description: RECORD_GRADE_DESCRIPTION,
      inputSchema: RecordGradeInput,
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    async (input) => recordGrade(token, input),
  );

  server.registerTool(
    'list_study_sessions',
    {
      title: 'List Akada study sessions',
      description: LIST_STUDY_SESSIONS_DESCRIPTION,
      inputSchema: ListStudySessionsInput,
      annotations: { readOnlyHint: true },
    },
    async (input) => listStudySessions(token, input),
  );

  registerNoteTools(server, token);
  registerQuizTools(server, token);
  registerWeakPointTools(server, token);
  registerDeleteTool(server, token);
  registerPrompts(server, token, scopes.includes(WRITE_SCOPE));

  return server;
}

const handler = createMcpHandler(
  ({ authInfo }) => {
    if (!authInfo) throw new Error('Missing MCP authentication.');
    // authenticate() already opened the token; it rides along rather than
    // being decrypted a second time.
    const payload = authInfo.extra?.payload as ReturnType<typeof readAccessToken> | undefined;
    return createServer(payload ?? readAccessToken(authInfo.token));
  },
  { responseMode: 'json' },
);

async function authenticate(request: NextRequest) {
  const authorization = request.headers.get('authorization');
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  try {
    const token = readAccessToken(match[1]);
    const { data, error } = await mcpSupabase(token.supabaseAccessToken).auth.getUser();
    // A 401 from here is indistinguishable from a malformed bearer token
    // once it reaches the client, so say which one it was in the log. No ids
    // or token material, only the reason.
    if (error && isAuthOutage(error)) {
      console.error('[mcp:auth] supabase could not check the session', error.status, error.message);
      return 'outage' as const;
    }
    if (error) {
      console.error('[mcp:auth] supabase session rejected', error.message);
      return null;
    }
    if (data.user?.id !== token.userId) {
      console.error('[mcp:auth] token subject does not match the supabase session');
      return null;
    }
    // Tokens issued before audience binding carry no resource; accept those
    // until they age out, and refuse any token minted for another server.
    if (token.resource !== undefined && !checkResource(token.resource)) {
      console.error('[mcp:auth] token was issued for a different resource');
      return null;
    }
    return { token: match[1], payload: token };
  } catch (cause) {
    console.error('[mcp:auth] bearer token could not be read', cause instanceof Error ? cause.message : cause);
    return null;
  }
}

function unauthorized(request: NextRequest) {
  return Response.json(
    { error: 'Unauthorized' },
    {
      status: 401,
      headers: {
        'Cache-Control': 'no-store',
        'WWW-Authenticate': `Bearer resource_metadata="${originFor(request.url)}/.well-known/oauth-protected-resource/mcp", scope="${MCP_SCOPES.join(' ')}"`,
      },
    },
  );
}

export async function POST(request: NextRequest) {
  const auth = await authenticate(request);
  if (!auth) return unauthorized(request);
  if (auth === 'outage') return oauthError('temporarily_unavailable', AUTH_OUTAGE, 503);
  const listenId = await listenRequestId(request);
  const response = await handler.fetch(request, {
    authInfo: {
      token: auth.token,
      clientId: auth.payload.clientId,
      scopes: auth.payload.scope.split(/\s+/).filter(Boolean),
      expiresAt: auth.payload.exp,
      resource: new URL(`${originFor(request.url)}/api/mcp`),
      extra: { payload: auth.payload },
    },
  });
  return listenId === undefined ? response : endListenAfterAcknowledgement(response, listenId, serverInfo());
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: { Allow: 'POST, OPTIONS' } });
}
