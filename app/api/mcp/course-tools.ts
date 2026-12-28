import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { courseFromCatalog, weeklyGoalForCredits } from '@/lib/catalog';
import { findByCode, normalizeCode } from '@/lib/catalog/search';
import { compareCourseOrder, nextCoursePosition } from '@/lib/data/course-order';
import type { Course } from '@/lib/data/types';
import {
  COURSE_CODE_MAX,
  COURSE_NAME_MAX,
  CREDITS_MAX,
  WEEKLY_GOAL_MAX,
  WEEKLY_GOAL_MIN,
  clampWeeklyGoalHours,
  cleanCourseCode,
  cleanCourseName,
  cleanCredits,
  cleanDisplayName,
  isIsoDate,
  sanitizeAssessments,
} from '@/lib/planner-safety';
import { readLiveSitting } from '@/lib/live-sitting';
import { studentDay } from '@/lib/student-day';
import { isElsewhere, planTerm, type StoredTerm } from '@/lib/term-plan';
import { PASTEL_PALETTE, seasonLabel } from '@/lib/utils';
import { mcpSupabase, readStudentSettings } from './_shared';
import {
  COURSE_NOT_IN_TERM,
  NO_COURSES,
  idParam,
  isMissingTable,
  NO_TERM,
  queryFailed,
  result,
  toolCrashed,
  toolError,
  type AuthenticatedToken,
  type McpSupabaseClient,
  type QueryFailure,
} from './_tool-kit';

/**
 * The course tools: finding a course, and putting courses into a term, which is the first thing a
 * student with an empty Akada needs and what every other tool hangs off.
 * Kept out of route.ts, which only registers them. Which term courses go into
 * is lib/term-plan.ts; names, credits, goals and colours are the rules
 * onboarding uses, so a course added from a chat and one added in the app are
 * the same row.
 */

const MAX_COURSES_PER_REQUEST = 12;

/** The unique index on (user, term, code): someone else just added it. */
const DUPLICATE = '23505';
/** A column this project has not added yet. */
const MISSING_COLUMN = ['42703', 'PGRST204'];

type CourseRow = Record<string, unknown>;

/** A course as these tools state it. Credits nobody gave read as null. */
function courseOut(row: CourseRow) {
  const credits = row.credits === null || row.credits === undefined ? null : Number(row.credits);
  return {
    id: String(row.id),
    code: String(row.code ?? ''),
    name: String(row.name ?? ''),
    credits,
    weekly_study_goal_hours: Number(row.weekly_goal_hours ?? 0),
  };
}

const keyOf = (row: CourseRow) => normalizeCode(String(row.code ?? ''));
const listCodes = (codes: string[]) => codes.join(', ');

/**
 * What compareCourseOrder reads off a course, taken from a raw row. A project
 * without sort_order reads every course as unplaced, oldest first.
 */
export function courseOrderKey(row: CourseRow) {
  return {
    position: typeof row.sort_order === 'number' ? row.sort_order : undefined,
    createdAt: String(row.created_at ?? ''),
  } as Course;
}

const CourseCode = z
  .string()
  .trim()
  .min(1)
  .max(COURSE_CODE_MAX)
  // What codes are compared on, so one with nothing in it cannot be kept apart.
  .refine((code) => /[\p{L}\p{N}]/u.test(code), 'A code needs a letter or a number.')
  .describe('As the university writes it, e.g. "ECON 100".');
const CourseName = z.string().trim().min(1).max(COURSE_NAME_MAX);
const Credits = z.number().min(0).max(CREDITS_MAX);
const WeeklyGoal = z.number().min(WEEKLY_GOAL_MIN).max(WEEKLY_GOAL_MAX);

/* ── Finding a course ─────────────────────────────────────────────────── */

/** Every course in the term Akada is on, or why there are none to read. */
async function termCourses(tool: string, token: AuthenticatedToken, supabase: McpSupabaseClient) {
  const settings = await readStudentSettings(token, supabase);
  if (!settings.semesterId) return { ok: false, error: toolError(NO_TERM), noTerm: true } as const;
  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .eq('user_id', token.userId)
    .eq('semester_id', settings.semesterId);
  if (error) return { ok: false, error: queryFailed(tool, 'courses read', error, 'Akada could not load courses.'), noTerm: false } as const;
  return { ok: true, settings, courses: (data ?? []) as CourseRow[] } as const;
}

export const FindCourseInput = z.object({ query: z.string().trim().max(120).optional() });

const FIND_COURSE_DESCRIPTION =
  'List the student’s courses this term with their ids and weekly hour goals, in the order Akada shows them. `query` narrows by code or name. If more than one course matches, ask the student which one they mean. If the course is not in Akada yet, add_courses adds it.';

/**
 * Codes are matched without their spaces or dashes as well as by the plain
 * text: students type "CS2001" for a course filed as "CS 2001". A code typed
 * in full is that course alone, so "CS 200" is not also "CS 2001".
 */
function matchCourses(courses: CourseRow[], query: string) {
  const text = (value: string) => value.toLowerCase().replace(/\s+/g, ' ').trim();
  const key = normalizeCode(query);
  const exact = courses.filter((row) => key && keyOf(row) === key);
  if (exact.length > 0) return exact;
  return courses.filter((row) => {
    const label = `${row.code} ${row.name}`;
    return text(label).includes(text(query)) || (key !== '' && normalizeCode(label).includes(key));
  });
}

export async function findCourseTool(
  token: AuthenticatedToken,
  { query }: z.infer<typeof FindCourseInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const term = await termCourses('find_course', token, supabase);
    // Nothing to find is an answer here, not a failure.
    if (!term.ok) return term.noTerm ? result({ courses: [], message: NO_TERM }) : term.error;
    if (term.courses.length === 0) return result({ courses: [], message: NO_COURSES });
    const ordered = [...term.courses].sort((a, b) => compareCourseOrder(courseOrderKey(a), courseOrderKey(b)));
    const found = query ? matchCourses(ordered, query) : ordered;
    if (found.length === 0) {
      const has = ordered.map((row) => `${row.code} ${row.name}`).join('; ');
      return result({ courses: [], message: `Nothing matches "${query}". The student has: ${has}. add_courses adds a new one.` });
    }
    return result({ courses: found.map(courseOut) });
  } catch (cause) {
    return toolCrashed('find_course', cause);
  }
}

/* ── Adding courses ───────────────────────────────────────────────────── */

const TermDate = (what: string) =>
  z.string().refine(isIsoDate, 'Use a real date, as YYYY-MM-DD.').optional().describe(what);

export const AddCoursesInput = z.object({
  courses: z
    .array(
      z.object({
        code: CourseCode,
        name: CourseName.optional(),
        credits: Credits.optional(),
        weekly_goal_hours: WeeklyGoal.optional().describe('Study hours a week the student wants. Left out, it is set from the credits.'),
      }),
    )
    .min(1)
    .max(MAX_COURSES_PER_REQUEST),
  term: z
    .object({
      label: z.string().trim().min(1).max(60).describe('e.g. "Spring 2027".'),
      start: TermDate('First day of classes, YYYY-MM-DD.'),
      end: TermDate('Last day of exams, YYYY-MM-DD.'),
    })
    .optional(),
});

const ADD_COURSES_DESCRIPTION =
  'Add courses to the student’s term, so tasks, hours and marks have somewhere to go. This is the first step for a student whose Akada is empty, and the step before create_tasks for a course that is not there yet. Codes and names come from the student or their outline. For a LUMS course `name` and `credits` can be left out and are filled from the LUMS course list. A course already in the term is skipped. Courses go into the term the student is in; an empty Akada is set to the term running or coming next. For another university, or another term, give `term` with its dates. While the current term has courses in it, the next one is started in Akada (Settings, Semester), not here.';

function toTerm(row: Record<string, unknown>): StoredTerm {
  const createdAt = String(row.created_at ?? '');
  const date = (value: unknown) => (typeof value === 'string' && value ? value.slice(0, 10) : null);
  const made = new Date(createdAt);
  return {
    id: String(row.id),
    // The same stand-in the app shows for a term saved without a name.
    label: String(row.label ?? '').trim() || seasonLabel(Number.isNaN(made.getTime()) ? undefined : made),
    startDate: date(row.start_date),
    endDate: date(row.end_date),
    createdAt,
  };
}

/** Colours in the order onboarding hands them out: the first one not used yet. */
function pickColors(existing: CourseRow[], count: number) {
  const used = new Set(existing.map((row) => String(row.color ?? '')));
  return Array.from({ length: count }, (_, index) => {
    const next =
      PASTEL_PALETTE.find((pastel) => !used.has(pastel.value)) ??
      PASTEL_PALETTE[(existing.length + index) % PASTEL_PALETTE.length];
    used.add(next.value);
    return next;
  });
}

export async function addCoursesTool(
  token: AuthenticatedToken,
  input: z.infer<typeof AddCoursesInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  const failed = (step: string, error: QueryFailure, message: string) => queryFailed('add_courses', step, error, message);
  try {
    // Claude often sends one call per course at the same moment. Two of them
    // can both find an empty Akada, or both add the same code; whichever
    // lands second starts over against what the first one wrote.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const settings = await readStudentSettings(token, supabase);
      const { today } = studentDay({ timeZone: settings.timeZone, dayEndingHour: settings.dayEndingHour });

      const termsRead = await supabase.from('semesters').select('*').eq('user_id', token.userId);
      if (termsRead.error) return failed('terms read', termsRead.error, 'Akada could not load the student’s terms.');
      const terms = ((termsRead.data ?? []) as Record<string, unknown>[]).map(toTerm);
      const active = terms.find((term) => term.id === settings.semesterId) ?? null;

      const readCourses = (termId: string) =>
        supabase.from('courses').select('*').eq('user_id', token.userId).eq('semester_id', termId);
      let existing: CourseRow[] = [];
      if (active) {
        const read = await readCourses(active.id);
        if (read.error) return failed('courses read', read.error, 'Akada could not load courses.');
        existing = (read.data ?? []) as CourseRow[];
      }

      const plan = planTerm({ today, active, activeHasCourses: existing.length > 0, terms, named: input.term });
      if (plan.kind === 'refuse') return toolError(plan.message);
      if (plan.kind === 'use' && plan.activate) {
        const read = await readCourses(plan.term.id);
        if (read.error) return failed('courses read', read.error, 'Akada could not load courses.');
        existing = (read.data ?? []) as CourseRow[];
      }
      const term =
        plan.kind === 'create'
          ? { label: plan.label, start_date: plan.start, end_date: plan.end }
          : (plan.patch ?? { label: plan.term.label, start_date: plan.term.startDate, end_date: plan.term.endDate });

      // What is new, by code whatever way it is spaced, and once each.
      const held = new Map(existing.map((row) => [keyOf(row), row]));
      const skipped = new Map<string, CourseRow>();
      const wanted = new Map<string, (typeof input.courses)[number]>();
      for (const course of input.courses) {
        const key = normalizeCode(course.code);
        const have = held.get(key);
        if (have) skipped.set(key, have);
        else if (!wanted.has(key)) wanted.set(key, course);
      }

      // Everything is settled before anything is written, so a course that
      // cannot be added never leaves half a term behind.
      const catalog = isElsewhere(input.term, today)
        ? null
        : await findByCode([...wanted.keys()], term.label);
      const nameless = [...wanted].filter(([key, course]) => !course.name && !catalog?.has(key)).map(([, course]) => course.code);
      if (nameless.length > 0) {
        return toolError(
          `${catalog ? 'Not in the LUMS list, so a name is needed' : 'A name is needed for'}: ${listCodes(nameless)}. Ask the student and send again. Nothing was added.`,
        );
      }
      const fromList: string[] = [];
      const fresh = [...wanted].map(([key, course]) => {
        const listed = catalog?.get(key);
        const known = listed && courseFromCatalog(listed, '');
        const code = known?.code ?? cleanCourseCode(course.code);
        const credits = cleanCredits(course.credits ?? listed?.credits);
        if (listed && (!course.name || (course.credits === undefined && listed.credits !== undefined))) fromList.push(code);
        return {
          code,
          name: course.name ? cleanCourseName(course.name) : known!.name,
          credits,
          weekly_goal_hours:
            course.weekly_goal_hours === undefined ? weeklyGoalForCredits(credits) : clampWeeklyGoalHours(course.weekly_goal_hours),
        };
      });

      // The term first: every course is filed under it.
      let termId = plan.kind === 'use' ? plan.term.id : '';
      if (plan.kind === 'use' && plan.patch) {
        const { error } = await supabase
          .from('semesters')
          .update(plan.patch)
          .eq('id', plan.term.id)
          .eq('user_id', token.userId);
        if (error) return failed('term update', error, 'Akada could not set the term. Nothing was added.');
      }
      if (plan.kind === 'create') {
        const { data, error } = await supabase
          .from('semesters')
          .insert({ user_id: token.userId, ...term })
          .select('*')
          .single();
        if (error) return failed('term insert', error, 'Akada could not set up the term. Nothing was added.');
        termId = String((data as Record<string, unknown>).id);
      }
      if (plan.kind === 'create' || plan.activate) {
        // The app opens on this term only if it still opens on the one read
        // above. Losing that race means another call set a term up first, so
        // the one made here goes and this starts over inside theirs.
        const seeded = await supabase
          .from('user_settings')
          .upsert({ user_id: token.userId }, { onConflict: 'user_id', ignoreDuplicates: true });
        if (seeded.error) return failed('settings insert', seeded.error, 'Akada could not open the term. No courses were added; send this again.');
        const claim = supabase
          .from('user_settings')
          .update({ active_semester_id: termId, updated_at: new Date().toISOString() })
          .eq('user_id', token.userId);
        const claimed = await (settings.semesterId
          ? claim.eq('active_semester_id', settings.semesterId)
          : claim.is('active_semester_id', null)
        ).select('user_id');
        if (claimed.error) return failed('settings update', claimed.error, 'Akada could not open the term. No courses were added; send this again.');
        if ((claimed.data ?? []).length === 0) {
          if (plan.kind === 'create') await supabase.from('semesters').delete().eq('id', termId).eq('user_id', token.userId);
          continue;
        }
      }

      let added: CourseRow[] = [];
      if (fresh.length > 0) {
        const colors = pickColors(existing, fresh.length);
        const position = nextCoursePosition(
          existing.map(courseOrderKey),
        );
        const rows = fresh.map((course, index) => ({
          user_id: token.userId,
          semester_id: termId,
          ...course,
          color: colors[index].value,
          tint: colors[index].tint,
          sort_order: Math.max(position, existing.length) + index,
        }));
        let write = await supabase.from('courses').insert(rows).select('*');
        // A project without the order column still takes the courses.
        if (write.error && MISSING_COLUMN.includes(write.error.code ?? '')) {
          write = await supabase.from('courses').insert(rows.map(({ sort_order: _order, ...row }) => row)).select('*');
        }
        if (write.error?.code === DUPLICATE) continue;
        if (write.error) return failed('courses insert', write.error, 'Akada could not add those courses.');
        added = (write.data ?? []) as CourseRow[];
      }

      // An account that has not been through setup is sent there by the app,
      // and setup starts a term of its own, which would put these courses out
      // of sight. They are set up now, so say so the way setup does.
      if (!settings.onboarded) {
        const name = settings.displayName ? '' : await accountName(supabase);
        const { error } = await supabase
          .from('user_settings')
          .update({ onboarding_complete: true, ...(name ? { display_name: name } : {}), updated_at: new Date().toISOString() })
          .eq('user_id', token.userId);
        if (error) return failed('setup update', error, 'The courses are in Akada, but setup could not be marked as done. Send the same request again; nothing is added twice.');
      }

      const over = term.end_date !== null && term.end_date < today;
      const datesKept = Boolean(input.term?.start && input.term.end) && (input.term?.start !== term.start_date || input.term?.end !== term.end_date);
      return result({
        term,
        added: added.map(courseOut),
        skipped: [...skipped.values()].map(courseOut),
        ...(fromList.length > 0 ? { filled_from_lums_list: fromList } : {}),
        message: [
          added.length > 0
            ? `Added ${listCodes(added.map((row) => String(row.code)))} to ${term.label}.`
            : `Nothing to add: ${term.label} already has ${skipped.size === 1 ? 'that course' : 'those courses'}.`,
          added.length > 0 && skipped.size > 0 ? `Already there: ${listCodes([...skipped.values()].map((row) => String(row.code)))}.` : '',
          datesKept ? `${term.label} keeps the dates it has in Akada, ${term.start_date ?? 'no start'} to ${term.end_date ?? 'no end'}.` : '',
          over ? `${term.label} ended on ${term.end_date}.` : '',
        ]
          .filter(Boolean)
          .join(' '),
      });
    }
    return toolError('Akada was being changed at the same time. Send this again; nothing is added twice.');
  } catch (cause) {
    return toolCrashed('add_courses', cause);
  }
}

/** The name given at sign up, which setup carries into the profile. Best effort. */
async function accountName(supabase: McpSupabaseClient): Promise<string> {
  try {
    const { data } = await supabase.auth.getUser();
    const name = data.user?.user_metadata?.display_name;
    return typeof name === 'string' ? cleanDisplayName(name) : '';
  } catch {
    return '';
  }
}

/* ── Changing a course ────────────────────────────────────────────────── */

export const UpdateCourseInput = z.object({
  course_id: idParam(),
  code: CourseCode.optional(),
  name: CourseName.optional(),
  credits: Credits.optional(),
  weekly_goal_hours: WeeklyGoal.optional(),
});

const UPDATE_COURSE_DESCRIPTION =
  'Change a course’s code, name, credits or weekly hour goal. Only the fields given change.';

export async function updateCourseTool(
  token: AuthenticatedToken,
  { course_id, code, name, credits, weekly_goal_hours }: z.infer<typeof UpdateCourseInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const patch: Record<string, unknown> = {};
    if (code !== undefined) patch.code = cleanCourseCode(code);
    if (name !== undefined) patch.name = cleanCourseName(name);
    if (credits !== undefined) patch.credits = cleanCredits(credits);
    if (weekly_goal_hours !== undefined) patch.weekly_goal_hours = clampWeeklyGoalHours(weekly_goal_hours);
    if (Object.keys(patch).length === 0) {
      return toolError('Nothing to change. Send at least one of code, name, credits or weekly_goal_hours.');
    }

    const term = await termCourses('update_course', token, supabase);
    if (!term.ok) return term.error;
    if (!term.courses.some((row) => row.id === course_id)) return toolError(COURSE_NOT_IN_TERM);
    const taken = (held: string) => toolError(`The student already has ${held} this term. Nothing was changed.`);
    const twin = code && term.courses.find((row) => row.id !== course_id && keyOf(row) === normalizeCode(code));
    if (twin) return taken(String(twin.code));

    const { data, error } = await supabase
      .from('courses')
      .update(patch)
      .eq('id', course_id)
      .eq('user_id', token.userId)
      .select('*')
      .maybeSingle();
    if (error?.code === DUPLICATE) return taken(String(patch.code));
    if (error) return queryFailed('update_course', 'course update', error, 'Akada could not change that course.');
    // Row security hides a row this student may not write, so an update that
    // touched nothing is the same refusal, never a quiet success.
    if (!data) return toolError(COURSE_NOT_IN_TERM);
    const course = courseOut(data as CourseRow);
    return result({ course, message: `Changed ${course.code}.` });
  } catch (cause) {
    return toolCrashed('update_course', cause);
  }
}

/* ── Deleting a course ────────────────────────────────────────────────── */

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

function timeLogged(seconds: number) {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? count(minutes, 'minute') : count(Math.round(minutes / 6) / 10, 'hour');
}

/**
 * Courses, for delete_items. A course with nothing recorded in it, one added
 * by mistake or dropped in the first week, can go from a chat. One with hours
 * or marks cannot: they are the one thing here nobody can put back, and the
 * prompt Claude shows before a delete does not say how many there are. All of
 * the courses asked for go, or none do.
 *
 * One statement does it. The tasks and everything else filed under a course
 * cascade from its row, so a delete that fails has deleted nothing.
 */
export async function deleteCourses(
  token: AuthenticatedToken,
  ids: string[],
  supabase: McpSupabaseClient,
) {
  const failed = (step: string, error: QueryFailure, message: string) =>
    queryFailed('delete_items', step, error, `${message} Nothing was deleted.`);
  const term = await termCourses('delete_items', token, supabase);
  if (!term.ok) return term.error;
  const rows = ids.map((id) => term.courses.find((course) => course.id === id));
  if (rows.some((row) => !row)) return toolError(`${COURSE_NOT_IN_TERM} Nothing was deleted.`);

  const mine = (table: string, columns: string) =>
    supabase.from(table).select(columns).eq('user_id', token.userId).in('course_id', ids);
  const [sessions, tasks, weakPoints] = await Promise.all([
    mine('sessions', 'course_id, duration_seconds'),
    mine('tasks', 'course_id'),
    mine('weak_points', 'course_id'),
  ]);
  if (sessions.error) return failed('sessions read', sessions.error, 'Akada could not check what is logged there.');
  if (tasks.error) return failed('tasks read', tasks.error, 'Akada could not check the tasks there.');
  if (weakPoints.error && !isMissingTable(weakPoints.error)) {
    return failed('weak points read', weakPoints.error, 'Akada could not check the weak points there.');
  }
  type Held = { course_id: string; duration_seconds?: number | null };
  const of = (data: unknown, id: unknown) => ((data ?? []) as Held[]).filter((held) => held.course_id === id);

  const inApp = 'The student can remove it in Akada: Settings, Courses.';
  const live = readLiveSitting(term.settings.liveSitting, Date.now())?.course_id;
  const gone: { id: string; code: string; name: string; said: string }[] = [];
  for (const row of rows as CourseRow[]) {
    const code = String(row.code ?? '');
    const sittings = of(sessions.data, row.id);
    const marks = sanitizeAssessments(row.assessments).filter((piece) => piece.score !== null).length;
    const rest = [
      of(tasks.data, row.id).length > 0 && count(of(tasks.data, row.id).length, 'task'),
      of(weakPoints.data, row.id).length > 0 && count(of(weakPoints.data, row.id).length, 'weak point'),
    ].filter(Boolean);
    if (sittings.length > 0 || marks > 0) {
      const seconds = sittings.reduce((sum, sitting) => sum + Number(sitting.duration_seconds ?? 0), 0);
      const going = [
        sittings.length > 0 && `${timeLogged(seconds)} logged in ${count(sittings.length, 'session')}`,
        marks > 0 && count(marks, 'mark'),
        ...rest,
      ].filter(Boolean);
      return toolError(`Nothing was deleted. ${code} still has ${going.join(', ')}, and all of it would go with the course. ${inApp}`);
    }
    // Settings refuses this one too: the sitting would have nowhere to be logged.
    if (live === row.id) {
      return toolError(`Nothing was deleted. The timer in Akada is on ${code}, and that sitting would be lost. ${inApp}`);
    }
    gone.push({ id: String(row.id), code, name: String(row.name ?? ''), said: rest.length > 0 ? `${code} and its ${rest.join(' and ')}` : code });
  }

  const { data, error } = await supabase
    .from('courses')
    .delete()
    .in('id', ids)
    .eq('user_id', token.userId)
    .select('id');
  if (error) return failed('courses delete', error, 'Akada could not delete that.');
  if ((data ?? []).length === 0) return toolError(COURSE_NOT_IN_TERM);
  return result({
    deleted: gone.map(({ id, code, name }) => ({ id, code, name })),
    restorable: false,
    message: `Deleted ${gone.map((course) => course.said).join('; ')}. This cannot be undone.`,
  });
}

/* ── Registration ─────────────────────────────────────────────────────── */

export function registerCourseTools(server: McpServer, token: AuthenticatedToken) {
  server.registerTool(
    'find_course',
    {
      title: 'Find an Akada course',
      description: FIND_COURSE_DESCRIPTION,
      inputSchema: FindCourseInput,
      annotations: { readOnlyHint: true },
    },
    async (input) => findCourseTool(token, input),
  );
  server.registerTool(
    'add_courses',
    {
      title: 'Add courses to Akada',
      description: ADD_COURSES_DESCRIPTION,
      inputSchema: AddCoursesInput,
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    async (input) => addCoursesTool(token, input),
  );
  server.registerTool(
    'update_course',
    {
      title: 'Change an Akada course',
      description: UPDATE_COURSE_DESCRIPTION,
      inputSchema: UpdateCourseInput,
      annotations: { destructiveHint: false, idempotentHint: true },
    },
    async (input) => updateCourseTool(token, input),
  );
}
