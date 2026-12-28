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
  cleanKind,
  cleanPages,
  cleanRecallKey,
  cleanRecallPrompt,
  cleanRecallSource,
  cleanWeight,
  isIsoDate,
  sanitizeAssessments,
  sanitizeGrading,
  sanitizeRecallHistory,
} from '@/lib/planner-safety';
import type { Assessment, Course, RecallRecord, RecallSource, RecallVerdict, Task } from '@/lib/data/types';
import { gradeProjection, gradeStanding, readingBacklog, readingRateDetail } from '@/lib/derive';
import {
  applyVerdict,
  looksLikeReading,
  readingPrompt,
  readRecall,
  recallCue,
  recallOfTask,
  scheduleRecall,
  type RecallState,
} from '@/lib/recall';
import { daysBetween } from '@/lib/utils';
import { shiftDate, studentDay, weekOf } from '@/lib/student-day';
import { readCredit } from '@/lib/progression/credit';
import { readRuns } from '@/lib/progression/runs';
import { compareCourseOrder } from '@/lib/data/course-order';
import { compareTaskOrder } from '@/lib/data/task-order';
import { checkResource, MCP_SCOPES, mcpSupabase, originFor, readStudentSettings, startRead } from './_shared';
import {
  describeFailure,
  isMissingTable,
  NO_TERM,
  result,
  toolCrashed,
  toolError,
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
import { readCurrentSession, registerLiveTool } from './live-tool';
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
const TASK_SORTS = ['due', 'priority', 'newest', 'mine'] as const;
type TaskSort = (typeof TASK_SORTS)[number];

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
    // Present only when asked for an order other than the default.
    sort: z.enum(TASK_SORTS).optional(),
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
    return { ok: false, error: toolError('That course is not in your active Akada semester. Find the course again with find_course and use the id it returns.') } as const;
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

// Due date first with undated tasks last, newest first inside a date. This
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
  return a.created_at < b.created_at ? 1 : -1;
}

// Where the student has put things, for `mine`: each course's place in their
// course order, and each task's place in its course's list. TaskRead carries
// neither, so they travel beside it rather than changing akada.tasks.v1.
type Arranged = { courseRank: Map<string, number>; position: Map<string, number> };

const NOTHING_ARRANGED: Arranged = { courseRank: new Map(), position: new Map() };

// The orders the Tasks screen offers. `priority` is its "what matters": high
// priority first, then soonest due. `mine` is its "your order": course by
// course in the student's course order, each course's tasks the way they were
// dragged or placed by reorder_tasks, unplaced ones after in "what matters".
export function taskOrder(sort: TaskSort, arranged: Arranged = NOTHING_ARRANGED) {
  const priorityFirst = (a: TaskRead, b: TaskRead) => (a.priority !== b.priority ? (a.priority === 'high' ? -1 : 1) : byDueDate(a, b));
  if (sort === 'newest') return (a: TaskRead, b: TaskRead) => (a.created_at === b.created_at ? 0 : a.created_at < b.created_at ? 1 : -1);
  if (sort === 'priority') return priorityFirst;
  if (sort === 'mine') {
    return (a: TaskRead, b: TaskRead) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.course.id !== b.course.id) return (arranged.courseRank.get(a.course.id) ?? 0) - (arranged.courseRank.get(b.course.id) ?? 0);
      const ap = arranged.position.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const bp = arranged.position.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return ap !== bp ? ap - bp : priorityFirst(a, b);
    };
  }
  return byDueDate;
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

    // The run needs weeks before this one, so sessions are read over a
    // wider window than the week being reported and filtered twice. Both
    // reads start alongside the courses, which they do not depend on; a
    // failed courses read is still the one reported first.
    const runFloor = shiftDate(day.today, -120);
    const sessionsAndTasks = startRead(Promise.all([
      supabase
        .from('sessions')
        // `*` rather than a column list so a project that has not re-run
        // supabase/schema.sql, and therefore has no break_seconds, still
        // answers instead of failing the whole week.
        .select('*')
        .eq('user_id', token.userId)
        .eq('semester_id', semesterId)
        .gte('date', runFloor),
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
      return toolError('That course is not available in your active Akada semester.');
    }

    const [{ data: sessions, error: sessionsError }, { data: tasks, error: tasksError }] = await sessionsAndTasks;
    const readError = sessionsError ?? tasksError;
    if (readError) {
      return queryFailed('get_weekly_stats', sessionsError ? 'sessions read' : 'tasks read', readError, 'Akada could not load that week.');
    }

    const inWeek = (sessions ?? []).filter((session) => session.date >= from && session.date <= to);
    const scoped = course_id ? inWeek.filter((session) => session.course_id === course_id) : inWeek;
    const secondsByCourse = new Map<string, number>();
    const breakSecondsByCourse = new Map<string, number>();
    scoped.forEach((session) => {
      secondsByCourse.set(session.course_id, (secondsByCourse.get(session.course_id) ?? 0) + Number(session.duration_seconds ?? 0));
      breakSecondsByCourse.set(
        session.course_id,
        (breakSecondsByCourse.get(session.course_id) ?? 0) + Number(session.break_seconds ?? 0),
      );
    });

    // Continuity is weeks, not days, and it is read through the very
    // same engine the app draws from rather than reimplemented here. Two
    // implementations of a rule this fiddly is two chances to tell the
    // student a different number than their own screen shows.
    const runCourses = (courses ?? []).map((course) => ({
      id: course.id,
      code: course.code,
      name: course.name,
      color: '',
      weeklyGoalHours: Number(course.weekly_goal_hours ?? 0),
      createdAt: '',
    }));
    const runs = readRuns(
      runCourses,
      readCredit(
        runCourses,
        (sessions ?? []).map((session) => ({
          id: String(session.id),
          courseId: session.course_id,
          taskId: session.task_id ?? null,
          date: session.date,
          durationSeconds: Number(session.duration_seconds ?? 0),
          note: '',
          createdAt: '',
        })),
        (tasks ?? []).map((task) => ({
          id: String(task.id),
          courseId: task.course_id,
          title: task.title,
          dueDate: null,
          priority: 'normal' as const,
          completed: true,
          completedAt: task.completed_at ?? null,
          createdAt: '',
          pages: task.pages ?? null,
        })),
      ),
      day.today,
    );

    const closed = (tasks ?? []).filter((task) => {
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
      // Weeks, not days. A week counts on four study days, or on three
      // spread across three courses; margin days are the grace layer and
      // are reported separately rather than folded into the study count.
      weekly_run: runs.current,
      weekly_run_best: runs.best,
    });
  } catch (cause) {
    return toolCrashed('get_weekly_stats', cause);
  }
}

const CreateTasksInput = z.object({
  course_id: z.string().uuid(),
  tasks: z.array(z.object({
    title: z.string().trim().min(1).max(160),
    due_date: z.string().regex(DATE, 'Use YYYY-MM-DD.').nullable().optional(),
    priority: z.enum(['high', 'normal']).default('normal'),
    description: z.string().trim().max(MAX_DESCRIPTION).optional(),
    subtasks: z.array(z.string().trim().min(1).max(MAX_SUBTASK_TITLE)).max(MAX_SUBTASKS_PER_TASK).optional(),
    kind: z.enum(TASK_KINDS).default('task'),
    weight: z.number().min(TASK_WEIGHT_MIN).max(TASK_WEIGHT_MAX).optional().describe('Percent of the course this piece is worth, only when the source states it.'),
    pages: z.number().int().min(TASK_PAGES_MIN).max(TASK_PAGES_MAX).optional().describe('How many pages a reading runs to, only when the source gives a range or count.'),
  })).min(1).max(MAX_TASKS_PER_REQUEST),
});

const CREATE_TASKS_DESCRIPTION = 'Add extracted readings, assignments, or preparation tasks to exactly one active-semester Akada course. Use find_course first. Only include a due date when the source explicitly gives one; do not invent deadlines. Say what each task is with `kind`: `exam` for a midterm, final, quiz or test, with its `weight` as a percentage of the course when the source states one; `reading` for something to read, with `pages` when the source gives a page range; `task` for everything else. This matters: exams and weighted work are what Akada counts down to and paces recall against, and readings feed the reading backlog and recall, so a midterm saved as a plain task is invisible to all of it. A task that the source breaks into steps can carry those steps as `subtasks`, which the student ticks off inside the task; use them for the real pieces of one piece of work, not as a way to add several unrelated tasks at once. `description` holds notes that belong with the task, such as the instructions or what the source said about it. Existing unfinished tasks with the same title and due date are skipped. Do not use this to record work the student has already finished: find the existing task with get_tasks and tick it with complete_tasks, because a second, finished copy leaves the original sitting on the list as overdue.';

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
    if (!course) return toolError('That course is not available in your active Akada semester. Find the course again first.');

    const { data: existing, error: existingError } = await supabase
      .from('tasks')
      .select('title, due_date')
      .eq('course_id', course.id)
      .eq('user_id', token.userId)
      .eq('completed', false);
    if (existingError) return queryFailed('create_tasks', 'duplicate check', existingError, 'Akada could not check your existing tasks.');

    const existingKeys = new Set((existing ?? []).map((task) => `${normalize(task.title)}|${task.due_date ?? ''}`));
    const seen = new Set<string>();
    const toInsert = tasks.flatMap((task) => {
      const title = task.title.trim().replace(/\s+/g, ' ');
      const dueDate = task.due_date ?? null;
      const taskKey = `${normalize(title)}|${dueDate ?? ''}`;
      if (existingKeys.has(taskKey) || seen.has(taskKey)) return [];
      seen.add(taskKey);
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
      return result({ course: { id: course.id, code: course.code, name: course.name }, created: [], skipped: tasks.length, message: 'Every task already exists in Akada.' });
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
    });
  } catch (cause) {
    return toolCrashed('create_tasks', cause);
  }
}

/* ── Recall ───────────────────────────────────────────────────────────── */

/**
 * The recall table, or a column it needs, is not there: a project that has
 * not re-run supabase/schema.sql since recall arrived. Same codes the app's
 * adapter reads, for the same reason, and by code only: a foreign key or a
 * check failing on the table names it in its message too, and is not fixed
 * by running schema.sql.
 */
function isMissingRecallTable(error: QueryFailure): boolean {
  return isMissingTable(error);
}

/** The student's day, as the recall tools take it. */
const RecallDay = {
  date: z
    .string()
    .regex(DATE, 'Use YYYY-MM-DD.')
    .refine(isIsoDate, 'That is not a date on the calendar.')
    .optional(),
  utc_offset_minutes: z.number().int().min(-840).max(840).optional(),
};

const RECALL_DAY_WORDS =
  'Akada already knows the student\'s day once they have opened the app since it started recording their time zone, so both of these are only overrides. `utc_offset_minutes` is the student\'s offset from UTC (300 for UTC+5); a prompt copied from Akada gives it, and when it is given the student\'s day is worked out from it. `date` is the student\'s own date, YYYY-MM-DD, used only when Akada has no clock for them. Without either, an answer is dated on UTC, which is a day out for part of every day away from Greenwich, and an answer dated a day early comes straight back as due.';

type StoredClock = { timeZone: string; dayEndingHour: number };

/**
 * The student's day, and the day any stored instant fell on for them.
 *
 * The server runs in UTC. An answer stamped with the server's date lands on
 * the day before for someone in Lahore answering at half past one in the
 * morning, where a slip is then due again the moment Today opens; and on the
 * day after for someone in the Americas answering in the evening. So the
 * offset decides when there is one: it comes from the student's own device,
 * by way of the copied prompt. Then the clock the app stored for them, which
 * is the same device's answer written ahead of time. Then `date`, which comes
 * from the model and may be carrying the date a conversation started on past
 * midnight. Then UTC. A date more than a day from the server's cannot be
 * anybody's today, so it is refused rather than written into a history where
 * it would sit ahead of every real answer.
 */
function recallDays(
  date: string | undefined,
  offsetMinutes: number | undefined,
  clock: StoredClock,
): { ok: true; today: string; dayOf: (instant: Date) => string } | { ok: false; error: ReturnType<typeof toolError> } {
  const { today, dayOf } = studentDay({ ...clock, offsetMinutes, date });
  if (Math.abs(daysBetween(new Date().toISOString().slice(0, 10), today)) > 1) {
    return {
      ok: false,
      error: toolError(`${today} is not today anywhere. Pass the student's own date, or leave it out and pass utc_offset_minutes.`),
    };
  }
  return { ok: true, today, dayOf };
}

const RECALL_NOT_STORED =
  'Akada has nowhere to store recall answers on this project yet. The student needs to run the latest supabase/schema.sql once; finished readings are still read off the task list in the meantime.';

type RecallCourse = { id: string; code: string; name: string };

/**
 * Everything recall reads, fetched the way the app fetches it: every course,
 * task and recall row in the active semester, with `*` so a project that
 * predates a column still answers, and the recall table allowed to be
 * missing entirely. The reading itself is lib/recall, the same code Today
 * runs, so a quiz in a chat and a card on Today cannot disagree about what
 * is due.
 */
async function loadRecall(
  tool: string,
  token: AuthenticatedToken,
  supabase: McpSupabaseClient,
  semesterId: string | null,
  today: string,
  dayOf?: (instant: Date) => string,
) {
  if (!semesterId) return { ok: false, error: toolError(NO_TERM) } as const;
  const [coursesRead, tasksRead, recallRead] = await Promise.all([
    supabase.from('courses').select('*').eq('user_id', token.userId).eq('semester_id', semesterId),
    supabase.from('tasks').select('*').eq('user_id', token.userId).eq('semester_id', semesterId),
    supabase.from('recall_items').select('*').eq('user_id', token.userId).eq('semester_id', semesterId),
  ]);
  if (coursesRead.error) return { ok: false, error: queryFailed(tool, 'courses read', coursesRead.error, 'Akada could not load courses.') } as const;
  if (tasksRead.error) return { ok: false, error: queryFailed(tool, 'tasks read', tasksRead.error, 'Akada could not load tasks.') } as const;
  const available = !recallRead.error;
  if (recallRead.error && !isMissingRecallTable(recallRead.error)) {
    return { ok: false, error: queryFailed(tool, 'recall read', recallRead.error, 'Akada could not load recall.') } as const;
  }

  const courseRows = (coursesRead.data ?? []) as Record<string, unknown>[];
  const courses: Course[] = courseRows.map((row) => ({
    id: String(row.id),
    code: String(row.code ?? ''),
    name: String(row.name ?? ''),
    color: '',
    weeklyGoalHours: Number(row.weekly_goal_hours ?? 0),
    createdAt: String(row.created_at ?? ''),
  }));
  const tasks: Task[] = ((tasksRead.data ?? []) as Record<string, unknown>[]).map((row) => {
    const measure = readTaskMeasure(row);
    return {
      id: String(row.id),
      courseId: String(row.course_id ?? ''),
      title: String(row.title ?? ''),
      description: typeof row.description === 'string' ? row.description : '',
      subtasks: readSubtasks(row.subtasks),
      dueDate: (row.due_date as string | null) ?? null,
      priority: row.priority === 'high' ? 'high' : 'normal',
      completed: Boolean(row.completed),
      completedAt: (row.completed_at as string | null) ?? null,
      createdAt: String(row.created_at ?? ''),
      kind: measure.kind,
      weight: measure.weight,
      pages: measure.pages,
    };
  });
  const records: RecallRecord[] = available
    ? ((recallRead.data ?? []) as Record<string, unknown>[]).map((row) => ({
        id: String(row.id),
        key: cleanRecallKey(row.item_key),
        courseId: String(row.course_id ?? ''),
        prompt: cleanRecallPrompt(row.prompt),
        source: cleanRecallSource(row.source),
        ref: typeof row.ref === 'string' ? row.ref : null,
        history: sanitizeRecallHistory(row.history),
        letGo: Boolean(row.let_go),
        createdAt: String(row.created_at ?? ''),
      }))
    : [];

  const byId = new Map<string, RecallCourse>(courses.map((c) => [c.id, { id: c.id, code: c.code, name: c.name }]));
  return {
    ok: true,
    available,
    courses: byId,
    tasks,
    records,
    reading: readRecall({ courses, tasks, records, today, dayOf }),
  } as const;
}

/** One kept thing as the connector states it: what, where, how it has gone, and when it is next. */
function recallOut(state: RecallState, course: RecallCourse | undefined) {
  return {
    key: state.key,
    course: course ?? null,
    prompt: state.prompt,
    kind: state.source,
    how_to_recall: recallCue(state),
    standing: state.standing === 'new' ? 'not asked yet' : state.standing,
    recent: state.history.slice(-5).map((answer) => ({ on: answer.on, verdict: answer.verdict })),
    due: state.due,
    due_on: state.dueOn,
    task: state.task
      ? {
          id: state.task.id,
          title: state.task.title,
          // Context for the questions, not an export of the notes.
          description: (state.task.description ?? '').slice(0, 600),
        }
      : null,
  };
}

const GetRecallInput = z.object({
  course_id: z.string().uuid().optional(),
  include_not_due: z.boolean().default(false),
  limit: z.number().int().min(1).max(50).default(20),
  ...RecallDay,
});

const GET_RECALL_DESCRIPTION =
  'Read what the student is keeping in Akada to be asked about from memory: finished readings (which come in on their own), concepts and steps they chose to keep, and lines they wrote down after a sitting. Each comes with how the last few recalls went and when it is next due. Use this to quiz the student on what is actually due, most urgent first, rather than on whatever comes to mind: one thing at a time, wait for their attempt before saying anything about it, never show the answer or a worked example first, and afterwards record how each attempt went with record_recall. `include_not_due` adds everything else being kept, for questions like "what am I shaky on in MATH". ' +
  RECALL_DAY_WORDS +
  ' This tool never changes Akada data.';

// Split out like getWeeklyStats, so a test can drive it with a double.
export async function getRecallTool(
  token: AuthenticatedToken,
  { course_id, include_not_due, limit, date, utc_offset_minutes }: z.infer<typeof GetRecallInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const settings = await readStudentSettings(token, supabase);
    const days = recallDays(date, utc_offset_minutes, settings);
    if (!days.ok) return days.error;
    const loaded = await loadRecall('get_recall', token, supabase, settings.semesterId, days.today, days.dayOf);
    if (!loaded.ok) return loaded.error;
    if (course_id && !loaded.courses.has(course_id)) {
      return toolError('That course is not in your active Akada semester. Find the course again with find_course and use the id it returns.');
    }
    const { reading, courses } = loaded;
    const inScope = (state: RecallState) => !course_id || state.courseId === course_id;
    const due = reading.due.filter(inScope);
    const rest = include_not_due
      ? reading.states
          .filter((state) => inScope(state) && !state.due)
          .sort((a, b) => a.dueOn.localeCompare(b.dueOn))
      : [];
    return result({
      schema_version: 'akada.recall.v1',
      today: reading.today,
      items: [...due, ...rest].slice(0, limit).map((state) => recallOut(state, courses.get(state.courseId))),
      due_count: due.length,
      by_course: [...reading.byCourse.values()]
        .filter((course) => !course_id || course.courseId === course_id)
        .map((course) => ({
          course: courses.get(course.courseId) ?? null,
          kept: course.kept,
          // Clear on several separate days running, which is what holds up
          // on an exam; `clear` is clear last time and not settled yet.
          settled: course.settled,
          clear: course.clear,
          hazy: course.hazy,
          gone: course.gone,
          not_asked_yet: course.fresh,
          due: course.due,
        })),
      message: loaded.available ? undefined : RECALL_NOT_STORED,
    });
  } catch (cause) {
    return toolCrashed('get_recall', cause);
  }
}

const RecordRecallInput = z.object({
  results: z
    .array(
      z.object({
        key: z.string().trim().min(1).max(200),
        verdict: z.enum(['clear', 'hazy', 'gone']),
      }),
    )
    .min(1)
    .max(30),
  ...RecallDay,
});

const RECORD_RECALL_DESCRIPTION =
  'Record how the student did when recalling things they keep in Akada, after you have quizzed them. Pass each item\'s `key` exactly as get_recall returned it, with the verdict the attempt earned: `clear` if they produced it correctly without help, `hazy` if they got part of it or needed a nudge, `gone` if they could not. Judge the attempt rather than the effort and do not round up: a hazy recorded as clear pushes the thing weeks out of sight, which is the one way this goes wrong. Akada works out when each thing comes up next from these answers, sooner for what slipped and further out for what stuck. A step recorded as gone is also unticked on its task, because its tick claimed the student could do it fresh. ' +
  RECALL_DAY_WORDS;

export async function recordRecallTool(
  token: AuthenticatedToken,
  { results, date, utc_offset_minutes }: z.infer<typeof RecordRecallInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const settings = await readStudentSettings(token, supabase);
    const days = recallDays(date, utc_offset_minutes, settings);
    if (!days.ok) return days.error;
    const today = days.today;
    const loaded = await loadRecall('record_recall', token, supabase, settings.semesterId, today, days.dayOf);
    if (!loaded.ok) return loaded.error;
    if (!loaded.available) return toolError(RECALL_NOT_STORED);

    const byKey = new Map(loaded.reading.states.map((state) => [state.key, state]));
    const unknown = results.filter((r) => !byKey.has(r.key)).map((r) => r.key);
    if (unknown.length > 0) {
      return toolError(`Akada is not keeping ${unknown.length === results.length ? 'any of those' : `${unknown.join(', ')}`}. Read the items again with get_recall and pass the keys it returns exactly as written.`);
    }

    // The last verdict for a key wins, the way a second answer the same day
    // replaces the first in the app.
    const verdicts = new Map(results.map((r) => [r.key, r.verdict as RecallVerdict]));
    const rows = [...verdicts.entries()].map(([key, verdict]) => {
      const state = byKey.get(key) as RecallState;
      return {
        state,
        verdict,
        history: applyVerdict(state.history, verdict, today),
      };
    });

    const { error: writeError } = await supabase
      .from('recall_items')
      .upsert(
        rows.map(({ state, history }) => ({
          user_id: token.userId,
          course_id: state.courseId,
          item_key: state.key,
          prompt: state.prompt,
          source: state.source,
          ref: state.ref,
          history,
          let_go: false,
          updated_at: new Date().toISOString(),
        })),
        { onConflict: 'user_id,item_key' },
      )
      .select('*');
    if (writeError) {
      return isMissingRecallTable(writeError)
        ? toolError(RECALL_NOT_STORED)
        : queryFailed('record_recall', 'recall write', writeError, 'Akada could not save those answers.');
    }

    // Steps that went are unticked on their task, one write per task.
    const untick = new Map<string, Set<string>>();
    for (const { state, verdict } of rows) {
      if (verdict !== 'gone' || state.source !== 'step' || !state.task || !state.subtaskId) continue;
      if (!(state.task.subtasks ?? []).some((s) => s.id === state.subtaskId && s.completed)) continue;
      const ids = untick.get(state.task.id) ?? new Set<string>();
      ids.add(state.subtaskId);
      untick.set(state.task.id, ids);
    }
    const unticked: string[] = [];
    for (const [taskId, ids] of untick) {
      const task = loaded.tasks.find((t) => t.id === taskId);
      if (!task) continue;
      const { error } = await supabase
        .from('tasks')
        .update({
          subtasks: (task.subtasks ?? []).map((step) =>
            ids.has(step.id) ? { ...step, completed: false } : step,
          ),
        })
        .eq('id', taskId)
        .eq('user_id', token.userId);
      // The answers are saved. A tick that could not be taken off is said,
      // not allowed to undo them.
      if (error) console.error('[mcp:record_recall] untick failed', { code: error.code, message: error.message });
      else unticked.push(task.title);
    }

    return result({
      recorded: rows.map(({ state, verdict, history }) => {
        const examOn = state.examDays != null ? shiftDate(today, state.examDays) : null;
        return {
          key: state.key,
          prompt: state.prompt,
          verdict,
          next_due_on: scheduleRecall(history, state.origin, examOn).dueOn,
        };
      }),
      unticked_on: unticked,
    });
  } catch (cause) {
    return toolCrashed('record_recall', cause);
  }
}

const KeepForRecallInput = z.object({
  course_id: z.string().uuid(),
  items: z.array(z.string().trim().min(1).max(300)).max(40).optional(),
  task_id: z.string().uuid().optional(),
  ticked_steps: z.boolean().default(false),
});

const KEEP_FOR_RECALL_DESCRIPTION =
  'Keep things in Akada for the student to be asked about from memory, at widening gaps and pulled forward before an exam in that course. Each item is one short line phrased as what the student should be able to produce with the book shut, e.g. "the three conditions for continuity at a point" or "Thucydides: what the Athenians argue at Melos", not a bare topic like "continuity". Use find_course first. Finished readings come into recall on their own and need nothing here. Pass `task_id` with `ticked_steps: true` to keep the ticked steps of a task that lists concepts the student has marked as ones they can do fresh; pass `task_id` alone to keep a whole finished task. Keep only what the student asked for or agreed to: recall asks about everything kept, and a list padded with trivia is a list they stop answering. Things already kept on the course are skipped, and a thing the student had let go comes back with the answers it already had.';

export async function keepForRecallTool(
  token: AuthenticatedToken,
  { course_id, items, task_id, ticked_steps }: z.infer<typeof KeepForRecallInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    if ((items?.length ?? 0) === 0 && !task_id) {
      return toolError('Nothing to keep. Pass `items`, or a `task_id` for a finished task or its ticked steps.');
    }
    const { settings, day } = await studentToday(token, supabase);
    const loaded = await loadRecall('keep_for_recall', token, supabase, settings.semesterId, day.today, day.dayOf);
    if (!loaded.ok) return loaded.error;
    if (!loaded.available) return toolError(RECALL_NOT_STORED);
    const course = loaded.courses.get(course_id);
    if (!course) {
      return toolError('That course is not in your active Akada semester. Find the course again with find_course and use the id it returns.');
    }

    // The same rule the app keeps: keeping a thing that is already kept does
    // nothing, and keeping one that was let go brings it back as it was, with
    // its answers. Nothing kept is ever written over.
    const { reading } = loaded;
    const kept = reading.states.filter((s) => s.courseId === course_id);
    const letGo = reading.letGo.filter((s) => s.courseId === course_id);
    const keptKeys = new Set(kept.map((s) => s.key));
    const letGoKeys = new Set(letGo.map((s) => s.key));
    const keptPrompts = new Set(kept.map((s) => normalize(s.prompt)));
    const rows: { item_key: string; prompt: string; source: RecallSource; ref: string | null }[] = [];
    const revive = new Set<string>();

    for (const line of items ?? []) {
      const prompt = cleanRecallPrompt(line);
      if (!prompt || keptPrompts.has(normalize(prompt))) continue;
      keptPrompts.add(normalize(prompt));
      const was = letGo.find(
        (s) => (s.source === 'own' || s.source === 'note') && normalize(s.prompt) === normalize(prompt),
      );
      if (was) revive.add(was.key);
      else rows.push({ item_key: `own:${crypto.randomUUID()}`, prompt, source: 'own', ref: null });
    }

    if (task_id) {
      const task = loaded.tasks.find((t) => t.id === task_id);
      if (!task || task.courseId !== course_id) {
        return toolError('That task is not on this course in your active Akada semester. Read the tasks again with get_tasks and use the id it returns.');
      }
      if (ticked_steps) {
        for (const step of task.subtasks ?? []) {
          const key = `step:${task.id}:${step.id}`;
          if (!step.completed || keptKeys.has(key)) continue;
          if (letGoKeys.has(key)) revive.add(key);
          else rows.push({ item_key: key, prompt: cleanRecallPrompt(step.title), source: 'step', ref: `${task.id}:${step.id}` });
        }
      } else if (!task.completed) {
        return toolError('That task is not finished yet, so there is nothing to recall from it. Keep its ticked steps with ticked_steps: true, or keep it once it is done.');
      } else {
        // A reading written down twice is kept under one of its copies, which
        // may not be this one.
        const standing = recallOfTask(reading, task.id);
        if (standing?.letGo) revive.add(standing.letGo.key);
        else if (!standing) {
          const isReading = looksLikeReading(task);
          rows.push({
            item_key: `task:${task.id}`,
            prompt: cleanRecallPrompt(isReading ? readingPrompt(task.title) : task.title),
            source: isReading ? 'reading' : 'task',
            ref: task.id,
          });
        }
      }
    }

    if (rows.length === 0 && revive.size === 0) {
      return result({ course, kept: [], skipped: (items?.length ?? 0) + (task_id ? 1 : 0), message: 'Everything there is already being kept.' });
    }

    const written: Record<string, unknown>[] = [];
    if (rows.length > 0) {
      const { data, error } = await supabase
        .from('recall_items')
        // A key that is already a row stays exactly as it is, answers and all.
        .upsert(
          rows.map((row) => ({ ...row, user_id: token.userId, course_id, history: [], let_go: false })),
          { onConflict: 'user_id,item_key', ignoreDuplicates: true },
        )
        .select('*');
      if (error) {
        return isMissingRecallTable(error)
          ? toolError(RECALL_NOT_STORED)
          : queryFailed('keep_for_recall', 'recall write', error, 'Akada could not keep those.');
      }
      written.push(...((data ?? []) as Record<string, unknown>[]));
    }
    const broughtBack: Record<string, unknown>[] = [];
    if (revive.size > 0) {
      const { data, error } = await supabase
        .from('recall_items')
        .update({ let_go: false, updated_at: new Date().toISOString() })
        .eq('user_id', token.userId)
        .in('item_key', [...revive])
        .select('*');
      if (error) {
        return queryFailed('keep_for_recall', 'recall revive', error, 'Akada could not bring those back.');
      }
      broughtBack.push(...((data ?? []) as Record<string, unknown>[]));
    }
    const out = (row: Record<string, unknown>) => ({
      key: String(row.item_key ?? ''),
      prompt: String(row.prompt ?? ''),
    });
    return result({
      course,
      kept: written.map(out),
      brought_back: broughtBack.map(out),
      message: `Kept for ${course.code}. New things come up to be recalled from tomorrow, on Today in Akada or through get_recall; anything brought back keeps the answers it had.`,
    });
  } catch (cause) {
    return toolCrashed('keep_for_recall', cause);
  }
}

const LogStudySessionInput = z.object({
  course_id: z.string().uuid(),
  duration_minutes: z.number().int().min(1).max(Math.floor(MAX_SESSION_SECONDS / 60)),
  date: z.string().regex(DATE, 'Use YYYY-MM-DD.').optional(),
  task_id: z.string().uuid().optional(),
  note: z.string().trim().max(SESSION_NOTE_MAX).optional(),
  break_minutes: z.number().int().min(0).max(Math.floor(MAX_SESSION_SECONDS / 60)).optional(),
  // Taken loosely and checked by cleanScore below, so a score that does
  // not add up costs the score and never the sitting it came with.
  score: z.union([z.number(), z.string().max(20)]).optional(),
  score_out_of: z.union([z.number(), z.string().max(20)]).optional(),
});

const LOG_STUDY_SESSION_DESCRIPTION =
  'Record time the student actually spent studying one active-semester course, optionally against a specific task, with a note about what the sitting covered. Only log time the student reports; never estimate it. `date` defaults to the student’s own today (Akada keeps their time zone and when their day ends, so a sitting logged past midnight lands where the app would put it) and takes a past date for a sitting being written up after the fact. `duration_minutes` is focus time and must never include breaks; put rest in `break_minutes`, which is reported separately and does not count toward any goal. When the sitting was a practice paper the student marked, pass what it scored as `score` and what it was out of as `score_out_of`, both or neither (4.5 and 8 for 4.5/8). Only a score the student gives you: never estimate one, and never turn a percentage into a score out of something the paper was not marked out of. A score that does not add up is left off and said so; the sitting is logged either way.';

// Split out like createTasks, so a test can drive it against a double: this
// is the one write whose whole job is not to lose the hours, whatever comes
// with them.
export async function logStudySession(
  token: AuthenticatedToken,
  { course_id, duration_minutes, date, task_id, note, break_minutes, score, score_out_of }: z.infer<typeof LogStudySessionInput>,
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
    if (!course) return toolError('That course is not available in your active Akada semester. Find the course again first.');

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
      session: {
        id: String(saved.id ?? ''),
        date: (saved.date as string | null) ?? null,
        duration_minutes: Math.round(Number(saved.duration_seconds ?? 0) / 60),
        duration_seconds: Number(saved.duration_seconds ?? 0),
        break_minutes: Math.round(Number(saved.break_seconds ?? 0) / 60),
        ...(practice && !scoreDropped ? { score: practice.score, score_out_of: practice.outOf } : {}),
        note: typeof saved.note === 'string' ? saved.note : '',
        task_id: (saved.task_id as string | null) ?? null,
        course: { id: course.id, code: course.code, name: course.name },
      },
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
  session_id: z.string().uuid(),
  // The same ceiling log_study_session takes, so a note fixed here and a
  // note written with the sitting cannot differ in shape. Empty clears it.
  note: z.string().trim().max(SESSION_NOTE_MAX),
});

const UPDATE_STUDY_SESSION_DESCRIPTION =
  'Fix or rewrite the note on a study session that is already logged in the signed-in student’s active semester, by `session_id`. Use this when a sitting was written up wrong, or the student wants to say more about what it covered; to record a new sitting, use log_study_session instead. The session id comes back from log_study_session, and from `recent_sessions` in get_overview. `note` replaces the whole existing note, so include what should be kept; an empty note clears it. Only the note ever changes: the date, the minutes, the break, the task and any practice score stay exactly as they were logged.';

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
    const notFound = toolError('That study session is not in your active Akada semester. Check the id against get_overview’s recent_sessions, or the id log_study_session returned.');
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
    const practice = cleanScore(row.score, row.score_out_of);
    return result({
      session: {
        id: String(row.id ?? ''),
        date: (row.date as string | null) ?? null,
        duration_minutes: Math.round(Number(row.duration_seconds ?? 0) / 60),
        duration_seconds: Number(row.duration_seconds ?? 0),
        break_minutes: Math.round(Number(row.break_seconds ?? 0) / 60),
        ...(practice ? { score: practice.score, score_out_of: practice.outOf } : {}),
        note: typeof row.note === 'string' ? row.note : '',
        task_id: (row.task_id as string | null) ?? null,
        course: { id: course.id, code: course.code, name: course.name },
      },
      message: note ? 'The session’s note is changed.' : 'The session’s note is cleared.',
    });
  } catch (cause) {
    return toolCrashed('update_study_session', cause);
  }
}

// ---- Grades ----
// Both tools read the accepted scheme only, through the app's own sanitizers
// and gradeStanding, so a number said in chat is the number the course card
// draws. A pending proposal is never read here, same as everywhere else.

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
    dropped: standing.rows.filter((row) => standing.dropped.includes(row.id)).map((row) => row.label),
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
  course_id: z.string().uuid(),
  grades: z
    .array(
      z.object({
        component: z
          .string()
          .trim()
          .min(1)
          .max(120)
          .describe('The component’s label as get_grading_scheme returns it, e.g. "Quiz 3" or "Midterm".'),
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
  'Write the marks the student got back into one course’s accepted grading scheme in Akada, e.g. 17 out of 20 on Quiz 3. Name each component by its label from get_grading_scheme; a label that matches more than one is refused rather than guessed. Only record a mark the student gives you: never estimate one, and never turn a percentage into a score out of something the piece was not marked out of (for "85%" send 85 out of 100). `score: null` clears a mark entered by mistake. Every mark in the request is checked before anything is written, so one that does not add up writes none of them. Returns where the course now stands; for what the rest needs to go like, use get_grade_projection.';

// Split out like logStudySession, so a test can drive it against a double.
export async function recordGrade(
  token: AuthenticatedToken,
  { course_id, grades }: z.infer<typeof RecordGradeInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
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
    const { error } = await supabase
      .from('courses')
      .update({ assessments })
      .eq('id', course.id)
      .eq('user_id', token.userId);
    if (error) return queryFailed('record_grade', 'assessments write', error, 'Akada could not save those marks.');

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

const GetGradeProjectionInput = z.object({
  course_id: z.string().uuid(),
  target_percent: z
    .number()
    .min(0)
    .max(100)
    .optional()
    .describe('The course mark the student is aiming for, as a percentage. For a letter, use the cutoff the course outline gives; never assume one.'),
  solve_for: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .optional()
    .describe('One unmarked component to solve for, e.g. "Final". Needs target_percent.'),
  assume_percent: z
    .number()
    .min(0)
    .max(100)
    .optional()
    .describe('With solve_for: how the other unmarked components are assumed to go. Defaults to the student’s average so far.'),
});

const GET_GRADE_PROJECTION_DESCRIPTION =
  'Work out where one course can still end up from the marks recorded in Akada: the mark banked already (the floor if nothing else scored), the ceiling if everything left came back full, and, given `target_percent`, the average every unmarked component needs to reach it. For "what do I need on the final", pass the component as `solve_for`: the other unmarked pieces are assumed to go at the student’s average so far unless `assume_percent` says otherwise, so say that assumption back. Drop rules ("best 6 of 7") are applied exactly as on the course page. Akada never assigns letters: when the student asks for an A-, use the cutoff from their course outline and say where it came from, or ask them for it. On a course graded relatively the percentage is a position against the class, not a grade, so say that too. This tool never changes Akada data.';

export async function getGradeProjection(
  token: AuthenticatedToken,
  { course_id, target_percent, solve_for, assume_percent }: z.infer<typeof GetGradeProjectionInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    if (solve_for && target_percent === undefined) {
      return toolError('solve_for needs a target_percent to solve toward. Ask the student what mark they are aiming for.');
    }
    const owned = await loadOwnCourse('get_grade_projection', token, course_id, supabase);
    if (!owned.ok) return owned.error;
    const { course } = owned;
    const assessments = sanitizeAssessments(course.assessments);
    if (assessments.length === 0) return noSchemeYet(course.code, Boolean(readGrading(course.grading).pending));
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
      schema_version: 'akada.grade_projection.v1',
      course: { id: course.id, code: course.code, name: course.name },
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
    return toolCrashed('get_grade_projection', cause);
  }
}

// ---- Deleting ----

const DeleteTasksInput = z.object({
  task_ids: z.array(z.string().uuid()).min(1).max(MAX_TASKS_PER_REQUEST),
});

const DELETE_TASKS_DESCRIPTION =
  'Permanently delete tasks from the signed-in student’s active semester. Read the tasks with get_tasks first and pass the ids it returns. Only for tasks the student wants gone: a duplicate, something added by mistake, a reading the course dropped. Work the student finished is ticked with complete_tasks instead, because a finished task is what feeds their week in Stats and deleting it takes that away. When cleaning up duplicates, say which copies will go and which stays before calling this. Study time logged against a deleted task stays logged, under its course.';

export async function deleteTasks(
  token: AuthenticatedToken,
  { task_ids }: z.infer<typeof DeleteTasksInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const ids = [...new Set(task_ids)];
    // Every id has to be the student's and in their active semester before
    // any of them goes, the same all-or-nothing check the other task writes
    // make.
    const owned = await loadOwnTasks('delete_tasks', token, ids, supabase);
    if (!owned.ok) return owned.error;
    const { error } = await supabase
      .from('tasks')
      .delete()
      .in('id', ids)
      .eq('user_id', token.userId);
    if (error) return queryFailed('delete_tasks', 'tasks delete', error, 'Akada could not delete those tasks.');
    const deleted = owned.tasks.map((task) => {
      const course = owned.courses.get(task.course_id as string);
      return {
        id: String(task.id),
        title: String(task.title ?? ''),
        due_date: (task.due_date as string | null) ?? null,
        completed: Boolean(task.completed),
        course: course ? { id: course.id, code: course.code, name: course.name } : null,
      };
    });
    return result({
      deleted,
      message: `Deleted ${deleted.length} task${deleted.length === 1 ? '' : 's'}.`,
    });
  } catch (cause) {
    return toolCrashed('delete_tasks', cause);
  }
}

const DeleteStudySessionInput = z.object({
  session_id: z.string().uuid(),
});

const DELETE_STUDY_SESSION_DESCRIPTION =
  'Permanently delete one study session from the signed-in student’s active semester, by `session_id`. Only when the student says a sitting should not be there: logged twice, logged against the wrong course, or never happened. Its hours come off the week in Stats and off the course’s goal. If only the note is wrong, use update_study_session instead. The id comes from `recent_sessions` in get_overview, or from what log_study_session returned; say which sitting it is (date, course, minutes) before deleting it.';

export async function deleteStudySession(
  token: AuthenticatedToken,
  { session_id }: z.infer<typeof DeleteStudySessionInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const semesterId = await activeSemesterId(token, supabase);
    if (!semesterId) return toolError(NO_TERM);
    const notFound = toolError('That study session is not in your active Akada semester. Check the id against get_overview’s recent_sessions, or the id log_study_session returned.');
    // Ownership the same two steps updateStudySession takes: the row is the
    // student's, and its course is in the term they are studying.
    const { data: existing, error: sessionError } = await supabase
      .from('sessions')
      .select('*')
      .eq('id', session_id)
      .eq('user_id', token.userId)
      .maybeSingle();
    if (sessionError) return queryFailed('delete_study_session', 'session lookup', sessionError, 'Akada could not look up that study session.');
    if (!existing) return notFound;
    const { data: course, error: courseError } = await supabase
      .from('courses')
      .select('id, code, name')
      .eq('id', String(existing.course_id ?? ''))
      .eq('user_id', token.userId)
      .eq('semester_id', semesterId)
      .maybeSingle();
    if (courseError) return queryFailed('delete_study_session', 'course lookup', courseError, 'Akada could not look up that session’s course.');
    if (!course) return notFound;

    // Its focus and break segments go with it: session_segments cascades.
    const { error: deleteError } = await supabase
      .from('sessions')
      .delete()
      .eq('id', session_id)
      .eq('user_id', token.userId);
    if (deleteError) return queryFailed('delete_study_session', 'session delete', deleteError, 'Akada could not delete that study session.');

    const row = existing as Record<string, unknown>;
    const minutes = Math.round(Number(row.duration_seconds ?? 0) / 60);
    return result({
      deleted: {
        id: String(row.id ?? ''),
        date: (row.date as string | null) ?? null,
        duration_minutes: minutes,
        note: typeof row.note === 'string' ? row.note : '',
        course: { id: course.id, code: course.code, name: course.name },
      },
      message: `Deleted the ${minutes}-minute ${course.code} session from ${String(row.date ?? '')}.`,
    });
  } catch (cause) {
    return toolCrashed('delete_study_session', cause);
  }
}

// ---- Course order ----

// What compareCourseOrder reads off a course, taken from a raw row. A project
// without sort_order reads every course as unplaced, oldest first.
function courseOrderKey(row: Record<string, unknown>) {
  return {
    position: typeof row.sort_order === 'number' ? row.sort_order : undefined,
    createdAt: String(row.created_at ?? ''),
  } as Course;
}

const MAX_COURSES_PER_REORDER = 40;

const ReorderCoursesInput = z.object({
  course_ids: z
    .array(z.string().uuid())
    .min(1)
    .max(MAX_COURSES_PER_REORDER)
    .describe('Courses in the order they should go, first to last. Any course left out keeps its place after these.'),
});

const REORDER_COURSES_DESCRIPTION =
  'Change the order the student’s active-semester courses sit in on their dashboard, the same order dragging the cards sets. Pass `course_ids` first to last; use find_course or get_overview for the ids. A partial list is fine: the courses named go first in that order and the rest follow in the order they already had. Only the order changes, nothing else about any course. Returns the full new order.';

export async function reorderCourses(
  token: AuthenticatedToken,
  { course_ids }: z.infer<typeof ReorderCoursesInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    if (new Set(course_ids).size !== course_ids.length) return toolError('A course is named twice. Name each course once.');
    const semesterId = await activeSemesterId(token, supabase);
    if (!semesterId) return toolError(NO_TERM);
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('user_id', token.userId)
      .eq('semester_id', semesterId);
    if (error) return queryFailed('reorder_courses', 'courses read', error, 'Akada could not load courses.');
    const rows = ((data ?? []) as Record<string, unknown>[]).sort((a, b) => compareCourseOrder(courseOrderKey(a), courseOrderKey(b)));
    const byId = new Map(rows.map((row) => [String(row.id), row]));
    const missing = course_ids.filter((id) => !byId.has(id));
    if (missing.length > 0) {
      return toolError(`${missing.length === course_ids.length ? 'No' : 'Not every'} course in that request is in your active Akada semester. Find the courses again with find_course and use the ids it returns.`);
    }
    const named = new Set(course_ids);
    const order = [...course_ids.map((id) => byId.get(id)!), ...rows.filter((row) => !named.has(String(row.id)))];

    // One write per course, the way the dashboard's reorderCourses does it,
    // each repeating the user_id filter rather than trusting the read.
    const writes = await Promise.all(
      order.map((row, index) =>
        supabase.from('courses').update({ sort_order: index }).eq('id', String(row.id)).eq('user_id', token.userId),
      ),
    );
    const failure = writes.find((write) => write.error)?.error ?? null;
    if (failure) {
      if (failure.code === '42703' || failure.code === 'PGRST204') {
        return queryFailed('reorder_courses', 'order write', failure, 'Course order could not be saved. This Akada project needs the latest supabase/schema.sql run once first.');
      }
      return queryFailed('reorder_courses', 'order write', failure, 'Akada could not save the course order.');
    }
    return result({
      courses: order.map((row, index) => ({ id: String(row.id), code: String(row.code ?? ''), name: String(row.name ?? ''), position: index })),
      message: `Courses are now in this order: ${order.map((row) => String(row.code ?? '')).join(', ')}.`,
    });
  } catch (cause) {
    return toolCrashed('reorder_courses', cause);
  }
}

const MAX_TASKS_PER_REORDER = 200;

const ReorderTasksInput = z.object({
  course_id: z.string().uuid(),
  task_ids: z
    .array(z.string().uuid())
    .min(1)
    .max(MAX_TASKS_PER_REORDER)
    .describe('Open tasks of that course, in the order they should go, first to last. Any open task left out keeps its place after these.'),
});

const REORDER_TASKS_DESCRIPTION =
  'Change the order one active-semester course’s open tasks sit in: the order the student drags them into on the course page, and what get_tasks returns with `sort: "mine"`. Pass the course and `task_ids` first to last; get the ids from get_tasks. A partial list is fine, e.g. one id to put a task first: the tasks named go first in that order and the rest follow in the order they already had. Finished tasks have no place in the list and are refused. Only the order changes, nothing else about any task. Returns the course’s full new order.';

export async function reorderTasks(
  token: AuthenticatedToken,
  { course_id, task_ids }: z.infer<typeof ReorderTasksInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    if (new Set(task_ids).size !== task_ids.length) return toolError('A task is named twice. Name each task once.');
    const owned = await loadOwnCourse('reorder_tasks', token, course_id, supabase);
    if (!owned.ok) return owned.error;
    const { course } = owned;
    // `*` for the same reason as everywhere else here: sort_order and kind are
    // additive columns, and an un-migrated project still answers the read.
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', token.userId)
      .eq('course_id', course.id);
    if (error) return queryFailed('reorder_tasks', 'tasks read', error, 'Akada could not load that course’s tasks.');
    const rows = (data ?? []) as Record<string, unknown>[];
    const done = new Set(rows.filter((row) => row.completed).map((row) => String(row.id)));
    // The course's open list in the order it reads now, through the same
    // comparator the course page draws with.
    const open = rows
      .filter((row) => !row.completed)
      .map((row) => ({
        id: String(row.id),
        title: String(row.title ?? ''),
        courseId: course.id,
        dueDate: (row.due_date as string | null) ?? null,
        priority: row.priority === 'high' ? ('high' as const) : ('normal' as const),
        completed: false,
        completedAt: null,
        createdAt: String(row.created_at ?? ''),
        position: typeof row.sort_order === 'number' ? row.sort_order : undefined,
      }))
      .sort(compareTaskOrder);
    const byId = new Map(open.map((task) => [task.id, task]));
    const finished = task_ids.filter((id) => done.has(id));
    if (finished.length > 0) {
      return toolError(`${finished.length === 1 ? 'One of those tasks is' : `${finished.length} of those tasks are`} already done, and a finished task has no place in the list. Leave ${finished.length === 1 ? 'it' : 'them'} out.`);
    }
    const missing = task_ids.filter((id) => !byId.has(id));
    if (missing.length > 0) {
      return toolError(`${missing.length === task_ids.length ? 'No' : 'Not every'} task in that request is an open task of ${course.code}. Read the course’s tasks again with get_tasks and use the ids it returns.`);
    }
    const named = new Set(task_ids);
    const order = [...task_ids.map((id) => byId.get(id)!), ...open.filter((task) => !named.has(task.id))];

    // One write per task, the way the course page's reorderTasks does it,
    // each repeating the user_id filter rather than trusting the read.
    const writes = await Promise.all(
      order.map((task, index) =>
        supabase.from('tasks').update({ sort_order: index }).eq('id', task.id).eq('user_id', token.userId),
      ),
    );
    const failure = writes.find((write) => write.error)?.error ?? null;
    if (failure) {
      if (failure.code === '42703' || failure.code === 'PGRST204') {
        return queryFailed('reorder_tasks', 'order write', failure, 'Task order could not be saved. This Akada project needs the latest supabase/schema.sql run once first.');
      }
      return queryFailed('reorder_tasks', 'order write', failure, 'Akada could not save the task order.');
    }
    return result({
      course: { id: course.id, code: course.code, name: course.name },
      tasks: order.map((task, index) => ({ id: task.id, title: task.title, due_date: task.dueDate, position: index })),
      message: `${course.code}’s tasks are now in this order: ${order.map((task) => task.title).join('; ')}.`,
    });
  } catch (cause) {
    return toolCrashed('reorder_tasks', cause);
  }
}

// ---- Study session history ----

const MAX_SESSIONS_PER_READ = 200;

const ListStudySessionsInput = z.object({
  course_id: z.string().uuid().optional(),
  from: z.string().regex(DATE, 'Use YYYY-MM-DD.').optional().describe('Only sessions on or after this date, the student’s own calendar day.'),
  to: z.string().regex(DATE, 'Use YYYY-MM-DD.').optional().describe('Only sessions on or before this date, the student’s own calendar day. For "before the 10th", pass the 9th.'),
  limit: z.number().int().min(1).max(MAX_SESSIONS_PER_READ).default(50),
  cursor: z.string().max(500).optional().describe('`next_cursor` from the previous page, with the same filters.'),
});

const LIST_STUDY_SESSIONS_DESCRIPTION =
  'List the signed-in student’s logged study sessions in the active semester, newest first. This is the tool for "what did I study in course X", for sessions before or between dates, and for any sitting older than the handful get_overview shows. Narrow with `course_id`, and with `from` and `to` (both inclusive, YYYY-MM-DD, the student’s own calendar day). Each session carries its `id`, `date`, `duration_seconds`, `note` and `course`. `meta.total` is how many matched; when there are more than `limit`, pass `next_cursor` back as `cursor` with the same filters for the next page. This tool never changes Akada data.';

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
    // still answers. Scoped by user and semester like get_overview; ordering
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
    if (course_id && !byId.has(course_id)) return toolError('That course is not available in your active Akada semester.');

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

// ---- Reading backlog ----

const MAX_BACKLOG_ROWS = 50;

const GetReadingBacklogInput = z.object({
  course_id: z.string().uuid().optional(),
  by_date: z
    .string()
    .regex(DATE, 'Use YYYY-MM-DD.')
    .optional()
    .describe('Only count readings due on or before this date, e.g. the day before a midterm. Overdue readings are always counted; undated ones are reported on their own.'),
});

const GET_READING_BACKLOG_DESCRIPTION =
  'Read how much unfinished reading the student has and how long it will take them: readings on the list, their pages, and hours at the student’s own pace. The pace is pages an hour measured from the readings they have finished against the time they logged on them, the same number the Today screen uses; until there is enough of that it is a plain 20 pages an hour and `pace.measured` is false, so do not call it their pace then. Readings with no page count are counted but cannot be timed, so say how many there are. With `by_date` (for "before the midterm", take the exam’s date from get_tasks) it also says how many hours a day that comes to. This tool never changes Akada data.';

export async function getReadingBacklog(
  token: AuthenticatedToken,
  { course_id, by_date }: z.infer<typeof GetReadingBacklogInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const { settings, day } = await studentToday(token, supabase);
    const semesterId = settings.semesterId;
    if (!semesterId) return result({ readings: [], message: NO_TERM });
    const today = day.today;
    if (by_date && by_date < today) return toolError(`${by_date} has already passed. Give a date from today on.`);

    const [{ data: courses, error: coursesError }, { data: taskRows, error: tasksError }, { data: sessionRows, error: sessionsError }] = await Promise.all([
      supabase.from('courses').select('id, code, name').eq('user_id', token.userId).eq('semester_id', semesterId),
      // `*` so a project without the kind/pages columns reads every row as a
      // plain task, which simply means no backlog, instead of failing.
      supabase.from('tasks').select('*').eq('user_id', token.userId).eq('semester_id', semesterId),
      supabase.from('sessions').select('task_id, duration_seconds').eq('user_id', token.userId).eq('semester_id', semesterId),
    ]);
    const readError = coursesError ?? tasksError ?? sessionsError;
    if (readError) {
      const step = coursesError ? 'courses read' : tasksError ? 'tasks read' : 'sessions read';
      return queryFailed('get_reading_backlog', step, readError, 'Akada could not load the reading list.');
    }
    const byId = new Map((courses ?? []).map((course) => [course.id as string, course]));
    if (course_id && !byId.has(course_id)) return toolError('That course is not available in your active Akada semester.');

    const tasks: Task[] = ((taskRows ?? []) as Record<string, unknown>[])
      .filter((row) => byId.has(row.course_id as string))
      .map((row) => ({
        id: String(row.id),
        courseId: String(row.course_id),
        title: String(row.title ?? ''),
        dueDate: (row.due_date as string | null) ?? null,
        priority: row.priority === 'high' ? 'high' : 'normal',
        completed: Boolean(row.completed),
        completedAt: (row.completed_at as string | null) ?? null,
        createdAt: String(row.created_at ?? ''),
        ...readTaskMeasure(row),
      }));
    // Pace is the student's across every course, the way the app reads it:
    // one course rarely has enough finished reading to say anything alone.
    const pace = readingRateDetail(
      tasks,
      ((sessionRows ?? []) as Record<string, unknown>[]).map((row) => ({
        taskId: (row.task_id as string | null) ?? null,
        durationSeconds: Number(row.duration_seconds ?? 0),
      })),
    );

    const backlog = readingBacklog(tasks).filter((task) => !course_id || task.courseId === course_id);
    const inScope = by_date ? backlog.filter((task) => task.dueDate && task.dueDate <= by_date) : backlog;
    const undated = by_date ? backlog.filter((task) => !task.dueDate) : [];
    const hours = (pages: number) => ONE_DECIMAL(pages / pace.pagesPerHour);
    const tally = (list: Task[]) => {
      const pages = list.reduce((acc, task) => acc + (task.pages || 0), 0);
      return { readings: list.length, pages, hours: hours(pages), without_pages: list.filter((task) => !task.pages).length };
    };

    const totals = tally(inScope);
    const perCourse = [...new Set(inScope.map((task) => task.courseId))].map((id) => {
      const course = byId.get(id)!;
      return { course: { id: course.id, code: course.code, name: course.name }, ...tally(inScope.filter((task) => task.courseId === id)) };
    });
    // Today counts as a day to read in, so a date tomorrow leaves two.
    const daysLeft = by_date ? daysBetween(today, by_date) + 1 : null;

    const paceLine = pace.measured
      ? `At the student's pace of ${pace.pagesPerHour} pages an hour`
      : `At a default ${pace.pagesPerHour} pages an hour (not enough finished reading has been timed to know their own pace yet)`;
    const message =
      totals.readings === 0
        ? by_date
          ? `No unfinished readings are due by ${by_date}.`
          : 'No unfinished readings on the list.'
        : `${paceLine}, ${totals.pages} pages comes to about ${totals.hours} hours` +
          (daysLeft ? `, ${ONE_DECIMAL(totals.hours / daysLeft)} a day over the ${daysLeft} day${daysLeft === 1 ? '' : 's'} to ${by_date}.` : '.') +
          (totals.without_pages > 0 ? ` ${totals.without_pages} reading${totals.without_pages === 1 ? ' has' : 's have'} no page count and ${totals.without_pages === 1 ? 'is' : 'are'} not in that.` : '');

    return result({
      schema_version: 'akada.reading_backlog.v1',
      pace: {
        pages_per_hour: pace.pagesPerHour,
        measured: pace.measured,
        based_on: { pages_read: pace.pagesRead, hours_logged: ONE_DECIMAL(pace.hoursRead) },
      },
      by_date: by_date ?? null,
      days_left: daysLeft,
      hours_per_day: daysLeft ? ONE_DECIMAL(totals.hours / daysLeft) : null,
      totals,
      courses: perCourse,
      undated: by_date ? tally(undated) : null,
      readings: inScope.slice(0, MAX_BACKLOG_ROWS).map((task) => {
        const course = byId.get(task.courseId)!;
        return {
          id: task.id,
          title: task.title,
          due_date: task.dueDate,
          overdue: Boolean(task.dueDate && task.dueDate < today),
          pages: task.pages ?? null,
          hours: task.pages ? hours(task.pages) : null,
          course: { id: course.id, code: course.code, name: course.name },
        };
      }),
      message,
    });
  } catch (cause) {
    return toolCrashed('get_reading_backlog', cause);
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
    description: 'Study planner: courses, tasks, study sessions, recall, notes and quizzes.',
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
  const server = completeAnnotations(
    limitToGrantedScopes(
      new McpServer(serverInfo(), { instructions: SERVER_INSTRUCTIONS }),
      scopes,
    ),
  );

  // First, so it is the first thing a client lists.
  registerBriefingTool(server, token);
  registerLiveTool(server, token);
  registerCourseTools(server, token);

  server.registerTool(
    'find_course',
    {
      title: 'Find an Akada course',
      description: 'Find one of the signed-in student’s courses in the active semester before creating tasks. Search by code or course name. If more than one course matches, ask the student which one they mean.',
      inputSchema: z.object({ query: z.string().trim().min(1).max(120) }),
      annotations: { readOnlyHint: true },
    },
    async ({ query }) => {
      try {
        const semesterId = await activeSemesterId(token);
        if (!semesterId) return result({ courses: [], message: NO_TERM });
        const { data, error } = await mcpSupabase(token.supabaseAccessToken)
          .from('courses')
          .select('id, code, name, credits, weekly_goal_hours')
          .eq('user_id', token.userId)
          .eq('semester_id', semesterId)
          .order('code');
        if (error) return queryFailed('find_course', 'courses read', error, 'Akada could not load courses.');
        const needle = normalize(query);
        const courses = (data ?? [])
          .filter((course) => normalize(`${course.code} ${course.name}`).includes(needle))
          .slice(0, 8)
          .map((course) => ({
            id: course.id,
            code: course.code,
            name: course.name,
            credits: course.credits ?? 4,
            weekly_study_goal_hours: Number(course.weekly_goal_hours),
          }));
        return result({ courses });
      } catch (cause) {
        return toolCrashed('find_course', cause);
      }
    },
  );

  server.registerTool(
    'get_tasks',
    {
      title: 'Read Akada tasks',
      description: 'Read the signed-in student’s active-semester tasks, soonest due first. Optionally narrow to a course, include completed tasks, or filter: `due_after` and `due_before` (both inclusive, YYYY-MM-DD) for "what is due this week", `priority`, and `kind` (exam, reading or task) for "when are my midterms". A date filter leaves out tasks with no due date. `sort` picks the order: `due` (default, soonest first, undated last), `priority` (high priority first, then soonest due, the app’s "what matters" order), `newest` (most recently added first), or `mine` (the order the student arranged: course by course in their course order, each course’s tasks as they dragged them or reorder_tasks placed them). `limit` caps how many come back after sorting; `meta.matching` says how many matched before it. This tool never changes Akada data.',
      inputSchema: z.object({
        course_id: z.string().uuid().optional(),
        include_completed: z.boolean().default(false),
        due_after: z.string().regex(DATE, 'Use YYYY-MM-DD.').optional().describe('Only tasks due on or after this date.'),
        due_before: z.string().regex(DATE, 'Use YYYY-MM-DD.').optional().describe('Only tasks due on or before this date.'),
        priority: z.enum(['high', 'normal']).optional(),
        kind: z.enum(TASK_KINDS).optional().describe('exam for midterms, finals and quizzes; reading; task for everything else.'),
        limit: z.number().int().min(1).max(MAX_TASKS_PER_READ).default(MAX_TASKS_PER_READ),
        sort: z.enum(TASK_SORTS).default('due').describe('due (default), priority (what matters most first), newest, or mine (the order the student arranged).'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ course_id, include_completed, due_after, due_before, priority, kind, limit, sort }) => {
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
          // `*` so the course order (sort_order, an additive column) comes
          // back where it exists, for `sort: mine`.
          .select('*')
          .eq('user_id', token.userId)
          .eq('semester_id', semesterId);
        if (courseError) return queryFailed('get_tasks', 'courses read', courseError, 'Akada could not load courses.');
        const allowed = new Map((courses ?? []).map((course) => [course.id, course]));
        if (course_id && !allowed.has(course_id)) return toolError('That course is not available in your active Akada semester.');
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
          .sort(taskOrder(sort, sort === 'mine' ? {
            courseRank: new Map(
              [...(courses ?? [])]
                .sort((a, b) => compareCourseOrder(courseOrderKey(a), courseOrderKey(b)))
                .map((course, index) => [String(course.id), index]),
            ),
            position: new Map(rows.flatMap((row) => (typeof row.sort_order === 'number' ? [[String(row.id), row.sort_order]] : []))),
          } : undefined));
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
            ...(sort !== 'due' ? { sort } : {}),
          },
        }));
      } catch (cause) {
        return toolCrashed('get_tasks', cause);
      }
    },
  );

  server.registerTool(
    'get_overview',
    {
      title: 'Read Akada study overview',
      description: 'Read a compact, read-only snapshot of active-semester courses, open-task counts, and recent study sessions for the signed-in student, plus `current_session`: the sitting on the timer right now, not logged yet (see get_current_session), or null. Courses come in the order the student keeps them on their dashboard, which reorder_courses changes. Each recent session carries its `id`, which is what update_study_session takes to fix its note.',
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      try {
        const supabase = mcpSupabase(token.supabaseAccessToken);
        const settings = await readStudentSettings(token, supabase);
        const semesterId = settings.semesterId;
        const live = startRead(readCurrentSession(token, supabase, settings.liveSitting));
        if (!semesterId) return result({ courses: [], recent_sessions: [], current_session: (await live)?.current ?? null, message: NO_TERM });
        const [{ data: courses, error: coursesError }, { data: tasks, error: tasksError }, { data: sessions, error: sessionsError }] = await Promise.all([
          // `*` so the dashboard order (sort_order, an additive column) is
          // read where it exists and simply absent where it does not.
          supabase.from('courses').select('*').eq('user_id', token.userId).eq('semester_id', semesterId),
          // Only open tasks are counted, so only open tasks are read.
          supabase.from('tasks').select('course_id, completed').eq('user_id', token.userId).eq('semester_id', semesterId).eq('completed', false),
          // `*` so a practice score comes back where a project has the
          // columns, and nothing breaks where it does not.
          supabase.from('sessions').select('*').eq('user_id', token.userId).eq('semester_id', semesterId).order('date', { ascending: false }).limit(12),
        ]);
        const overviewError = coursesError ?? tasksError ?? sessionsError;
        if (overviewError) {
          const step = coursesError ? 'courses read' : tasksError ? 'tasks read' : 'sessions read';
          return queryFailed('get_overview', step, overviewError, 'Akada could not load the study overview.');
        }
        const openByCourse = new Map<string, number>();
        (tasks ?? []).filter((task) => !task.completed).forEach((task) => openByCourse.set(task.course_id, (openByCourse.get(task.course_id) ?? 0) + 1));
        const courseById = new Map((courses ?? []).map((course) => [course.id, { id: course.id, code: course.code, name: course.name, weekly_goal_hours: course.weekly_goal_hours }]));
        const ordered = [...(courses ?? [])].sort((a, b) => compareCourseOrder(courseOrderKey(a), courseOrderKey(b)));
        return result({
          // The sitting on the timer, not logged yet and so not in recent_sessions.
          current_session: (await live)?.current ?? null,
          courses: ordered.map((course) => ({ id: course.id, code: course.code, name: course.name, weekly_study_goal_hours: Number(course.weekly_goal_hours), open_task_count: openByCourse.get(course.id) ?? 0 })),
          recent_sessions: (sessions ?? []).map((session) => {
            const practice = cleanScore(session.score, session.score_out_of);
            return {
              // So a sitting read here can be named to update_study_session.
              id: session.id,
              date: session.date,
              duration_seconds: session.duration_seconds,
              note: session.note,
              ...(practice ? { score: practice.score, score_out_of: practice.outOf } : {}),
              course: courseById.get(session.course_id) ?? null,
            };
          }),
        });
      } catch (cause) {
        return toolCrashed('get_overview', cause);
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
      description: 'Change tasks that already exist in the signed-in student’s active semester. Read the tasks with get_tasks first and pass the ids it returns. Only the fields you name are changed; everything you leave out keeps its current value. `description` is the notes that sit with the task, and passing it replaces the existing notes, so include what should be kept. `subtasks` likewise replaces the whole list of pieces, so send every piece the task should end up with, carrying over the ones already ticked. `kind`, `weight` and `pages` say what the task is and what it is worth, exactly as in create_tasks; pass null for `weight` or `pages` to clear one. A midterm or reading sitting on the list as a plain task is worth fixing here, since Akada counts down to exams and paces recall against them. To only tick a task off, prefer complete_tasks.',
      inputSchema: z.object({
        tasks: z.array(z.object({
          task_id: z.string().uuid(),
          title: z.string().trim().min(1).max(160).optional(),
          due_date: z.string().regex(DATE, 'Use YYYY-MM-DD.').nullable().optional(),
          priority: z.enum(['high', 'normal']).optional(),
          description: z.string().trim().max(MAX_DESCRIPTION).optional(),
          subtasks: z.array(z.object({
            title: z.string().trim().min(1).max(MAX_SUBTASK_TITLE),
            completed: z.boolean().default(false),
          })).max(MAX_SUBTASKS_PER_TASK).optional(),
          completed: z.boolean().optional(),
          kind: z.enum(TASK_KINDS).optional(),
          weight: z.number().min(TASK_WEIGHT_MIN).max(TASK_WEIGHT_MAX).nullable().optional(),
          pages: z.number().int().min(TASK_PAGES_MIN).max(TASK_PAGES_MAX).nullable().optional(),
        })).min(1).max(MAX_TASKS_PER_REQUEST),
      }),
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    async ({ tasks }) => {
      try {
        const ids = [...new Set(tasks.map((task) => task.task_id))];
        const owned = await loadOwnTasks('update_tasks', token, ids);
        if (!owned.ok) return owned.error;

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
          if (task.completed !== undefined) {
            patch.completed = task.completed;
            // Written here rather than left to the app, so a task ticked off
            // through the connector still lands on the right day in Stats.
            patch.completed_at = task.completed ? new Date().toISOString() : null;
          }
          // Only ever named when asked for, so a request that changes a due
          // date still runs against a project that has not added these.
          if (task.kind !== undefined) patch.kind = task.kind;
          if (task.weight !== undefined) patch.weight = task.weight;
          if (task.pages !== undefined) patch.pages = task.pages;
          if (Object.keys(patch).length === 0) continue;
          const { data, error } = await owned.supabase
            .from('tasks')
            .update(patch)
            .eq('id', task.task_id)
            .eq('user_id', token.userId)
            .select('*')
            .maybeSingle();
          if (error) return queryFailed('update_tasks', 'task update', error, 'Akada could not change that task.');
          if (data) updated.push(data as Record<string, unknown>);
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
    },
  );

  server.registerTool(
    'complete_tasks',
    {
      title: 'Tick Akada tasks off',
      description: 'Mark tasks in the signed-in student’s active semester as done, or put them back on the list with completed: false. Read the tasks with get_tasks first and pass the ids it returns. Ticking a task off is what feeds the student’s week in Stats, so only do it for work the student says is actually finished. When the student says they have finished something, this is the tool: tick the task that is already on the list rather than creating a new one marked done, which would leave the original sitting there as overdue.',
      inputSchema: z.object({
        task_ids: z.array(z.string().uuid()).min(1).max(MAX_TASKS_PER_REQUEST),
        completed: z.boolean().default(true),
      }),
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    async ({ task_ids, completed }) => {
      try {
        const ids = [...new Set(task_ids)];
        const owned = await loadOwnTasks('complete_tasks', token, ids);
        if (!owned.ok) return owned.error;
        const { data, error } = await owned.supabase
          .from('tasks')
          .update({ completed, completed_at: completed ? new Date().toISOString() : null })
          .in('id', ids)
          .eq('user_id', token.userId)
          .select('*');
        if (error) return queryFailed('complete_tasks', 'tasks update', error, 'Akada could not change those tasks.');
        return result({
          completed,
          tasks: ((data ?? []) as Record<string, unknown>[]).map((task) => {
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
        });
      } catch (cause) {
        return toolCrashed('complete_tasks', cause);
      }
    },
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
      description: 'Read how one week went: hours logged per course against each course’s weekly goal, break time taken alongside them, tasks ticked off, and the student’s current run of consecutive counting weeks. `week_offset` is 0 for this week, -1 for last week. `hours_logged` is focus only and `break_hours` is rest, which never counts toward a goal. For how the sittings themselves were shaped — block lengths, how often breaks ran over — use get_focus_pattern. This tool never changes Akada data.',
      inputSchema: z.object({
        week_offset: z.number().int().min(-12).max(0).default(0),
        course_id: z.string().uuid().optional(),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ week_offset, course_id }) => getWeeklyStats(token, { week_offset, course_id }),
  );

  server.registerTool(
    'get_focus_pattern',
    {
      title: 'Read the shape of Akada study sittings',
      description: 'Read how the student actually studies rather than how much: how long their blocks run, how often they finish the block they set, how long their breaks run against how long they meant them to, how much focus they get before the first break, and when in the day the work happens. Use this for questions about habits, rhythm, breaks and drift. For hours against goals use get_weekly_stats instead. The hourly breakdown is in the student’s own time zone once they have opened the app since Akada started keeping it; `utc_offset_minutes` (300 for UTC+5) overrides that, and with neither the breakdown is in UTC and `by_hour_offset_minutes` says so. `recent_sittings` carries what each block actually covered, written by the student on the break straight after it, so questions about rhythm and questions about content can be answered together. Only sittings timed in Akada with continuous mode have a shape to read; time logged after the fact contributes its totals but not its chain. This tool never changes Akada data.',
      inputSchema: z.object({
        days: z.number().int().min(1).max(180).default(28),
        course_id: z.string().uuid().optional(),
        utc_offset_minutes: z.number().int().min(-840).max(840).optional(),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ days, course_id, utc_offset_minutes: offsetOverride }) => {
      try {
        const supabase = mcpSupabase(token.supabaseAccessToken);
        const { settings, day } = await studentToday(token, supabase);
        const semesterId = settings.semesterId;
        if (!semesterId) return toolError(NO_TERM);
        // Hours of the student's day, off their stored zone unless told
        // otherwise. Only the zone: the late night cutoff moves which date a
        // sitting counts on, not what the clock on the wall said.
        const utc_offset_minutes = offsetOverride ?? day.zoneOffsetMinutes ?? 0;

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
          return toolError('That course is not available in your active Akada semester.');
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
    'delete_course',
    {
      title: 'Delete an Akada course',
      description: 'Permanently delete a course from the student’s active Akada semester by course_id. Also deletes all associated tasks and study sessions. Only call this when the student explicitly requests deleting the course.',
      inputSchema: z.object({
        course_id: z.string().uuid(),
      }),
      annotations: { destructiveHint: true },
    },
    async ({ course_id }) => {
      try {
        const semesterId = await activeSemesterId(token);
        if (!semesterId) return toolError(NO_TERM);
        const supabase = mcpSupabase(token.supabaseAccessToken);
        const { data: course, error: courseError } = await supabase
          .from('courses')
          .select('id, code, name')
          .eq('id', course_id)
          .eq('user_id', token.userId)
          .eq('semester_id', semesterId)
          .maybeSingle();
        if (courseError) return queryFailed('delete_course', 'course lookup', courseError, 'Akada could not look up that course.');
        if (!course) {
          return toolError('That course is not available in your active Akada semester. Find the course again first.');
        }

        const { error: sessionsError } = await supabase
          .from('sessions')
          .delete()
          .eq('course_id', course.id)
          .eq('user_id', token.userId);
        if (sessionsError) return queryFailed('delete_course', 'sessions delete', sessionsError, 'Akada could not remove study sessions for this course.');

        const { error: tasksError } = await supabase
          .from('tasks')
          .delete()
          .eq('course_id', course.id)
          .eq('user_id', token.userId);
        if (tasksError) return queryFailed('delete_course', 'tasks delete', tasksError, 'Akada could not remove tasks for this course.');

        const { error: deleteError } = await supabase
          .from('courses')
          .delete()
          .eq('id', course.id)
          .eq('user_id', token.userId)
          .eq('semester_id', semesterId);
        if (deleteError) return queryFailed('delete_course', 'course delete', deleteError, 'Akada could not delete that course.');

        return result({
          deleted: true,
          course: {
            id: course.id,
            code: course.code,
            name: course.name,
          },
          message: `Deleted course ${course.code} (${course.name}) and all associated tasks and study sessions.`,
        });
      } catch (cause) {
        return toolCrashed('delete_course', cause);
      }
    },
  );

  server.registerTool(
    'get_grading_scheme',
    {
      title: 'Read how an Akada course is graded',
      description: 'Read the grading scheme Akada holds for one of the signed-in student’s courses: every graded component and its weight, whether the course is graded absolutely or relatively, and any rule where not every item counts. Returns both the accepted scheme and any scheme still waiting for the student to accept it. This tool never changes Akada data.',
      inputSchema: z.object({ course_id: z.string().uuid() }),
      annotations: { readOnlyHint: true },
    },
    async ({ course_id }) => {
      try {
        const owned = await loadOwnCourse('get_grading_scheme', token, course_id);
        if (!owned.ok) return owned.error;
        const { course } = owned;
        const grading = readGrading(course.grading);
        return result({
          schema_version: 'akada.grading.v1',
          course: { id: course.id, code: course.code, name: course.name },
          accepted: {
            components: readComponents(course.assessments),
            basis: grading.basis ?? 'absolute',
            drop_rules: grading.dropRules,
          },
          pending: grading.pending
            ? {
                components: readComponents(grading.pending.assessments),
                basis: grading.pending.basis,
                drop_rules: grading.pending.dropRules,
                note: grading.pending.note,
                source: grading.pending.source,
                created_at: grading.pending.createdAt,
              }
            : null,
          message: grading.pending
            ? 'A proposed scheme is waiting for the student to accept it on the course page. Nothing is projected from it until they do.'
            : undefined,
        });
      } catch (cause) {
        return toolCrashed('get_grading_scheme', cause);
      }
    },
  );

  server.registerTool(
    'set_grading_scheme',
    {
      title: 'Propose how an Akada course is graded',
      description:
        'Record how one of the signed-in student’s courses is graded, read off a course outline or syllabus the student has given you. Do not call this from the course code alone or from what the course usually looks like: only call it against an outline the student has actually attached. Cover every graded component with what it is worth as a percentage of the course, say whether the course is graded absolutely or relatively (when the outline does not say, pass absolute and say in `note` that it was assumed), and give a drop rule wherever not every item counts (put those items in a shared `group` and name that group in `drop_rules`). An item under a drop rule carries what one counted item is worth: "best 5 of 7 response papers, 30%" is seven papers at 6 each with keep 5, so the weights come to 100 counting only the kept items. When revising a scheme the student already accepted, keep each component’s label as it is, because marks already entered move across by label. This does NOT take effect on its own: it lands as a proposal on the course page and the student has to accept it before Akada projects anything from it. Tell the student to go and look at it. Calling this again replaces any proposal not yet accepted, and never touches a scheme the student already accepted.',
      inputSchema: z.object({
        course_id: z.string().uuid(),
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
          .describe('absolute: a fixed scale. relative: curved, ranked against the class.'),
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
          .describe('Anything the outline was vague or silent about. Shown to the student under the rows.'),
        source: z
          .string()
          .trim()
          .max(200)
          .default('')
          .describe('Where this came from, e.g. the file name of the outline.'),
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
    'get_recall',
    {
      title: 'Read what the student is keeping for recall',
      description: GET_RECALL_DESCRIPTION,
      inputSchema: GetRecallInput,
      annotations: { readOnlyHint: true },
    },
    async (input) => getRecallTool(token, input),
  );

  server.registerTool(
    'record_recall',
    {
      title: 'Record how a recall went',
      description: RECORD_RECALL_DESCRIPTION,
      inputSchema: RecordRecallInput,
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    async (input) => recordRecallTool(token, input),
  );

  server.registerTool(
    'keep_for_recall',
    {
      title: 'Keep things to be recalled',
      description: KEEP_FOR_RECALL_DESCRIPTION,
      inputSchema: KeepForRecallInput,
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    async (input) => keepForRecallTool(token, input),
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
    'get_grade_projection',
    {
      title: 'Work out what an Akada course still needs',
      description: GET_GRADE_PROJECTION_DESCRIPTION,
      inputSchema: GetGradeProjectionInput,
      annotations: { readOnlyHint: true },
    },
    async (input) => getGradeProjection(token, input),
  );

  server.registerTool(
    'delete_tasks',
    {
      title: 'Delete Akada tasks',
      description: DELETE_TASKS_DESCRIPTION,
      inputSchema: DeleteTasksInput,
      annotations: { destructiveHint: true },
    },
    async (input) => deleteTasks(token, input),
  );

  server.registerTool(
    'delete_study_session',
    {
      title: 'Delete an Akada study session',
      description: DELETE_STUDY_SESSION_DESCRIPTION,
      inputSchema: DeleteStudySessionInput,
      annotations: { destructiveHint: true },
    },
    async (input) => deleteStudySession(token, input),
  );

  server.registerTool(
    'reorder_courses',
    {
      title: 'Reorder Akada courses',
      description: REORDER_COURSES_DESCRIPTION,
      inputSchema: ReorderCoursesInput,
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    async (input) => reorderCourses(token, input),
  );

  server.registerTool(
    'reorder_tasks',
    {
      title: 'Reorder an Akada course’s tasks',
      description: REORDER_TASKS_DESCRIPTION,
      inputSchema: ReorderTasksInput,
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    async (input) => reorderTasks(token, input),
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

  server.registerTool(
    'get_reading_backlog',
    {
      title: 'Read the Akada reading backlog',
      description: GET_READING_BACKLOG_DESCRIPTION,
      inputSchema: GetReadingBacklogInput,
      annotations: { readOnlyHint: true },
    },
    async (input) => getReadingBacklog(token, input),
  );

  registerNoteTools(server, token);
  registerQuizTools(server, token);
  registerWeakPointTools(server, token);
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
