import { createClient } from '@/lib/supabase';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { NOT_SIGNED_IN, type DataProvider } from './data-provider';
import { restoreDeleted } from './restore-deleted';
import { DELETED_KEPT_DAYS, isDeletedKind, type DeletedItem } from '@/lib/deleted-items';
import { sortCourses } from './course-order';
import { AlreadyLoggedError } from './already-logged';
import { claimDeviceStorage } from '@/lib/session-cleanup';
import type {
  Course,
  RecallRecord,
  RecallRecordInput,
  RecallRecords,
  Session,
  StudyNote,
  StudyNoteInput,
  StudyNotes,
  NoteCheckResult,
  NoteRead,
  NoteSource,
  Quiz,
  QuizAttempt,
  Quizzes,
  WeakPoint,
  WeakPoints,
  WeakPointStatus,
  Task,
  TaskSubtask,
  Semester,
  NewSemesterInput,
  SessionFilters,
  TaskFilters,
  UserSettings,
} from './types';
import {
  clampSessionSeconds,
  cleanRecovery,
  cleanScore,
  isLoggableDuration,
  sanitizeSegments,
  sanitizeSession,
  totalBreakSeconds,
} from '@/lib/session-safety';
import { seasonLabel } from '@/lib/utils';
import { cleanDayEndingHour, cleanTimeZone } from '@/lib/student-day';
import type { LiveSittingSnapshot } from '@/lib/live-sitting';
import { cleanChecks } from '@/lib/notes/checks';
import { cleanReads } from '@/lib/notes/reads';
import { cleanNoteMarkdown, cleanNoteTitle } from '@/lib/notes/limits';
import { cleanAttempts, cleanQuestions } from '@/lib/quiz/format';
import { attachSegments, dropCutChain, segmentWindowStart } from './segment-rows';
import {
  clampDailyGoalHours,
  clampWeeklyGoalHours,
  assertAvatarUrl,
  cleanAvatarUrl,
  cleanCourseCode,
  cleanCourseName,
  cleanCredits,
  cleanInstructor,
  cleanMeetingTime,
  cleanSection,
  cleanDisplayName,
  cleanCompletedVia,
  cleanKind,
  cleanOptionalDate,
  cleanPages,
  cleanRecallKey,
  cleanRecallPrompt,
  cleanRecallSource,
  cleanSessionNote,
  cleanTaskTitle,
  cleanText,
  cleanWeight,
  sanitizeAssessments,
  sanitizeGrading,
  sanitizeRecallHistory,
  requireIsoDate,
} from '@/lib/planner-safety';

// ---- Row → model mappers ----

interface CourseRow {
  id: string;
  code: string;
  name: string;
  color: string;
  tint: string | null;
  weekly_goal_hours: number;
  created_at: string;
  credits: number | null;
  section: string | null;
  instructor: string | null;
  meeting_time: string | null;
  /**
   * Absent entirely against a database that has not run the latest
   * supabase/schema.sql, which is why the reads below never `.order()` on it
   * and sort in memory instead: PostgREST would reject the whole query for an
   * unknown column and the dashboard would show nothing at all.
   */
  sort_order?: number | null;
  /** Absent for the same reason, and for the same handling. */
  assessments?: unknown;
  /** Absent for the same reason, and for the same handling. */
  grading?: unknown;
}

interface SessionRow {
  id: string;
  course_id: string;
  task_id: string | null;
  date: string;
  duration_seconds: number;
  note: string;
  created_at: string;
  /** Added with continuous mode, so absent on a database still on an older
      schema. Read as zero there rather than as missing. */
  break_seconds?: number | string | null;
  /** A practice paper's score, added later still. Postgres numeric can
      arrive as a string. */
  score?: number | string | null;
  score_out_of?: number | string | null;
  /** Added with the idle rule; absent on an older schema. */
  recovery?: string | null;
}

interface TaskRow {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  subtasks: unknown;
  due_date: string | null;
  priority: 'high' | 'normal';
  completed: boolean;
  completed_at: string | null;
  created_at: string;
  /** Added with Skip, so absent on a database still on an older schema. */
  completed_via?: string | null;
  /** Added after the fact, so absent on a database still on an older schema. */
  kind?: string | null;
  weight?: number | string | null;
  pages?: number | string | null;
  sort_order?: number | null;
}

interface RecallRow {
  id: string;
  course_id: string;
  item_key: string;
  prompt: string;
  source: string;
  ref: string | null;
  history: unknown;
  let_go: boolean;
  created_at: string;
}

interface NoteRow {
  id: string;
  course_id: string | null;
  title: string;
  markdown: string;
  checks: unknown;
  source: string;
  /** Absent on a project that has not run the migration adding it. */
  task_id?: string | null;
  reads?: unknown;
  created_at: string;
  updated_at: string;
}

function rowToNote(r: NoteRow): StudyNote {
  const source: NoteSource = r.source === 'import' || r.source === 'mcp' ? r.source : 'app';
  return {
    id: r.id,
    courseId: r.course_id,
    title: r.title,
    markdown: r.markdown,
    checks: cleanChecks(r.checks),
    source,
    taskId: r.task_id ?? null,
    reads: cleanReads(r.reads),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

interface QuizRow {
  id: string;
  course_id: string | null;
  task_id: string | null;
  note_id: string | null;
  title: string;
  context: string | null;
  questions: unknown;
  attempts: unknown;
  timer_minutes?: number | null;
  created_at: string;
  updated_at: string;
}

function rowToQuiz(r: QuizRow): Quiz {
  return {
    id: r.id,
    courseId: r.course_id,
    taskId: r.task_id,
    noteId: r.note_id,
    title: r.title,
    context: r.context ?? '',
    questions: cleanQuestions(r.questions),
    attempts: cleanAttempts(r.attempts),
    timerMinutes: cleanTimerMinutes(r.timer_minutes),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/** A pre-migration project has no `timer_minutes` column at all; either way, garbage in storage never reaches the student as a countdown. */
function cleanTimerMinutes(value: number | null | undefined): number | null {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 180 ? (value as number) : null;
}

interface WeakPointRow {
  id: string;
  course_id: string;
  task_id: string | null;
  quiz_id: string | null;
  section: string | null;
  page_ref: string | null;
  summary: string;
  confusion: string | null;
  error_type: WeakPoint['errorType'];
  times_missed: number;
  first_seen_at: string;
  last_seen_at: string;
  status: WeakPointStatus;
  fixed_at: string | null;
}

function rowToWeakPoint(r: WeakPointRow): WeakPoint {
  return {
    id: r.id,
    courseId: r.course_id,
    taskId: r.task_id,
    quizId: r.quiz_id,
    section: r.section ?? '',
    pageRef: r.page_ref ?? '',
    summary: r.summary,
    confusion: r.confusion ?? '',
    errorType: r.error_type,
    timesMissed: r.times_missed,
    firstSeenAt: r.first_seen_at,
    lastSeenAt: r.last_seen_at,
    status: r.status === 'fixed' ? 'fixed' : 'open',
    fixedAt: r.fixed_at,
  };
}

// Each of these means the table or column is missing: run supabase/schema.sql.
// A student can do nothing about that, so the words they see leave it out and
// isMissingRecall says it in the console.
const WEAK_POINTS_UNAVAILABLE =
  'Weak points could not be saved. Please try again later.';

const QUIZZES_UNAVAILABLE =
  'Quizzes could not be saved. Please try again later.';

const NOTES_UNAVAILABLE =
  'Notes could not be saved. Please try again later.';
const NOTE_STUDY_UNAVAILABLE =
  'The note could not be linked to a task. Please try again later.';

interface SemesterRow {
  id: string;
  label: string;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
}

function rowToCourse(r: CourseRow): Course {
  return {
    id: r.id,
    code: cleanCourseCode(r.code),
    name: cleanCourseName(r.name),
    color: cleanText(r.color, 32) || '#A8B89B',
    tint: r.tint ? cleanText(r.tint, 32) : undefined,
    weeklyGoalHours: clampWeeklyGoalHours(r.weekly_goal_hours),
    createdAt: r.created_at,
    credits: cleanCredits(r.credits),
    section: cleanSection(r.section),
    instructor: cleanInstructor(r.instructor),
    meetingTime: cleanMeetingTime(r.meeting_time),
    position: typeof r.sort_order === 'number' ? r.sort_order : undefined,
    assessments: sanitizeAssessments(r.assessments),
    grading: sanitizeGrading(r.grading),
  };
}

function rowToSession(r: SessionRow): Session {
  const rest = Number(r.break_seconds);
  const practice = cleanScore(r.score, r.score_out_of);
  return sanitizeSession({
    id: r.id,
    courseId: r.course_id,
    taskId: r.task_id,
    date: r.date,
    durationSeconds: r.duration_seconds,
    note: r.note,
    createdAt: r.created_at,
    breakSeconds: Number.isFinite(rest) ? clampSessionSeconds(rest) : 0,
    ...(practice ? { score: practice.score, scoreOutOf: practice.outOf } : {}),
    recovery: cleanRecovery(r.recovery),
  });
}

function rowToTask(r: TaskRow): Task {
  return {
    id: r.id,
    courseId: cleanText(r.course_id, 80),
    title: cleanTaskTitle(r.title),
    description: cleanText(r.description ?? '', 5000),
    subtasks: sanitizeSubtasks(r.subtasks),
    dueDate: cleanOptionalDate(r.due_date),
    priority: r.priority === 'high' ? 'high' : 'normal',
    completed: Boolean(r.completed),
    completedAt: r.completed_at,
    completedVia: cleanCompletedVia(r.completed_via, Boolean(r.completed)),
    createdAt: r.created_at,
    kind: cleanKind(r.kind),
    weight: cleanWeight(r.weight),
    pages: cleanPages(r.pages),
    position: typeof r.sort_order === 'number' ? r.sort_order : undefined,
  };
}

function sanitizeSubtasks(value: unknown): TaskSubtask[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 50).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Partial<TaskSubtask>;
    const id = cleanText(String(row.id ?? ''), 80);
    const title = cleanText(String(row.title ?? ''), 300);
    return id && title ? [{ id, title, completed: Boolean(row.completed) }] : [];
  });
}

function rowToRecall(r: RecallRow): RecallRecord {
  return {
    id: r.id,
    key: cleanRecallKey(r.item_key),
    courseId: cleanText(r.course_id, 80),
    prompt: cleanRecallPrompt(r.prompt),
    source: cleanRecallSource(r.source),
    ref: r.ref ? cleanText(r.ref, 200) : null,
    history: sanitizeRecallHistory(r.history),
    letGo: Boolean(r.let_go),
    createdAt: r.created_at,
  };
}

function rowToSemester(r: SemesterRow, activeId: string | null): Semester {
  return {
    id: r.id,
    label: cleanText(r.label, 60) || seasonLabel(new Date(r.created_at)),
    startDate: cleanOptionalDate(r.start_date),
    endDate: cleanOptionalDate(r.end_date),
    createdAt: r.created_at,
    isActive: r.id === activeId,
  };
}

/**
 * Postgres 23505 is a unique-constraint violation. The only unique constraint
 * on courses is (user_id, semester_id, upper(code)), so this is always a
 * duplicate course code within the same semester, say so instead of
 * surfacing the raw constraint name. The same code in a different semester
 * (e.g. retaking CS101) is allowed and won't hit this.
 */
function courseWriteError(error: { code?: string }, code: string): Error {
  if (error.code === '23505') {
    return new Error(`You already have a course with the code ${code} this semester.`);
  }
  return error as unknown as Error;
}

/**
 * How session_segments is read back: a page is PostgREST's usual ceiling, and
 * ten of them is a term of sittings several times over. Past that the oldest
 * chains are left off, and those sittings read as the stretches they were
 * before continuous mode.
 */
// Where recordClock remembers the zone it last wrote, so it writes once per
// change rather than once per load.
const CLOCK_KEY = 'akada.clock.v1';

const SEGMENT_PAGE = 1000;
const SEGMENT_PAGES = 10;
const SEGMENTS_SETTLED_MS = 60 * 60 * 1000;

/** A large column already read, by row id, as of the row's updated_at. */
type Bodies = Map<string, { at: string; value: unknown }>;

/**
 * Postgres 42703 is "column does not exist". The only optional column the app
 * writes is courses.sort_order, which a project that has not re-run
 * supabase/schema.sql will not have, so this is how the course order degrades
 * to "everything else still works" rather than taking the page down with it.
 */
function isMissingOrderColumn(error: { code?: string; message?: string }): boolean {
  return error?.code === '42703' || Boolean(error?.message?.includes('sort_order'));
}

/**
 * A column the write named is not there: PostgREST's PGRST204 from its
 * schema cache, or Postgres's own 42703.
 */
function isMissingColumn(error: { code?: string }): boolean {
  return error.code === 'PGRST204' || error.code === '42703';
}

/**
 * The columns a task only sometimes has. Sent as a spread rather than as
 * fixed keys so a plain, undated, unweighted task writes exactly the insert
 * it always did — which is also what keeps it working against a project that
 * has not re-run supabase/schema.sql, since the columns are never mentioned.
 */
function taskExtras(input: Partial<Task>): Record<string, unknown> {
  const extras: Record<string, unknown> = {};
  if (input.kind && input.kind !== 'task') extras.kind = cleanKind(input.kind);
  const weight = cleanWeight(input.weight);
  if (weight !== null) extras.weight = weight;
  const pages = cleanPages(input.pages);
  if (pages !== null) extras.pages = pages;
  return extras;
}

const SKIP_UNAVAILABLE =
  'Skip could not be saved. Please try again later.';

const TASK_ORDER_UNAVAILABLE =
  'Task order could not be saved. Please try again later.';

const COURSE_ORDER_UNAVAILABLE =
  'Course order could not be saved. Please try again later.';

const RECALL_UNAVAILABLE =
  'Recall could not be saved. Please try again later.';

/**
 * The recall table, or a column it needs, is not there: a project that has
 * not re-run supabase/schema.sql since recall arrived. PostgREST reports a
 * missing table as PGRST205 (42P01 from older versions) and a missing column
 * as PGRST204 or 42703. By code only: every other failure on the table names
 * it in its message too, a foreign key or a check among them, and those are
 * not a missing table.
 */
function isMissingRecall(error: { code?: string } | null): boolean {
  const missing = Boolean(
    error && ['PGRST205', '42P01', 'PGRST204', '42703'].includes(error.code ?? ''),
  );
  if (missing && !toldAboutSchema) {
    toldAboutSchema = true;
    console.error('Akada: a table or column is missing. Run supabase/schema.sql.', error);
  }
  return missing;
}

let toldAboutSchema = false;

/** A recall write that failed, as something the reader can act on. */
function recallWriteError(error: { code?: string; message?: string }): Error {
  if (isMissingRecall(error)) return new Error(RECALL_UNAVAILABLE);
  // The course went, on another device or in another tab, after this screen
  // read it.
  if (error.code === '23503') return new Error('That course is not in this semester any more.');
  return error as unknown as Error;
}

/**
 * A session that ends while a page is open, because it was signed out from
 * another device or its refresh token stopped being accepted, used to leave
 * the page in place with every read failing under it. The reader saw errors
 * and no reason. It goes to sign in instead, and comes back to the page it
 * was on. Nothing stored on the device is touched, so a running sitting is
 * still there afterwards. A sign-out from Settings navigates on its own and
 * wins; on a public page there is nothing to protect and nowhere to go.
 */
function sendToSignIn() {
  if (typeof window === 'undefined') return;
  const { pathname, search } = window.location;
  if (pathname === '/' || pathname.startsWith('/auth')) return;
  window.location.replace(`/auth?next=${encodeURIComponent(pathname + search)}`);
}

export class SupabaseAdapter implements DataProvider {
  private supabase = createClient();

  /**
   * Who is signed in, and which term they are studying, answered once.
   *
   * Every read on this adapter used to start with `auth.getSession()` and a
   * `user_settings` lookup of its own. A dashboard opens six reads at once,
   * so that was six identical `user_settings` queries plus six trips through
   * Supabase's auth lock, which serializes them — courses, tasks, sessions
   * and semesters queueing one behind the other, about seven seconds to
   * first paint.
   *
   * The promise is cached rather than the value, so six callers in the same
   * tick share one request instead of racing to fill the cache. A rejection
   * is never kept: a read that failed because the network was down has to be
   * allowed to succeed on the next try.
   */
  private cachedUserId: Promise<string> | null = null;
  private cachedSemesterId: Promise<string> | null = null;
  private cachedSemesterFor: string | null = null;

  // Rows already read, by row id. Kept until sign-out: a row is only ever
  // used when the server has just listed its id for whoever is signed in.
  private segmentRows = new Map<string, unknown[]>();
  private noteBodies: Bodies = new Map();
  private quizBodies: Bodies = new Map();

  constructor() {
    // A user id that outlived its session would read one account's rows
    // under another's, so any change in who is signed in throws both away.
    // A token refresh is the same person and keeps them.
    this.supabase.auth.onAuthStateChange((event, session) => {
      if (event !== 'TOKEN_REFRESHED') this.forget();
      if (session?.user) claimDeviceStorage(session.user.id);
      if (event === 'SIGNED_OUT') {
        this.segmentRows.clear();
        this.noteBodies.clear();
        this.quizBodies.clear();
        sendToSignIn();
      }
    });
  }

  private forget() {
    this.cachedUserId = null;
    this.cachedSemesterId = null;
    this.cachedSemesterFor = null;
  }

  /** Remembers a semester this adapter just made active, saving a re-read. */
  private rememberSemester(uid: string, semesterId: string) {
    this.cachedSemesterFor = uid;
    this.cachedSemesterId = Promise.resolve(semesterId);
  }

  private userId(): Promise<string> {
    if (this.cachedUserId) return this.cachedUserId;
    const pending = this.readUserId();
    this.cachedUserId = pending;
    pending.catch(() => {
      if (this.cachedUserId === pending) this.cachedUserId = null;
    });
    return pending;
  }

  private async readUserId(): Promise<string> {
    const { data: { session }, error } = await this.supabase.auth.getSession();
    if (session?.user) return session.user.id;
    // An expired token that could not be renewed offline leaves no session
    // either, and that is a connection problem, not a sign-out.
    if (isAuthRetryableFetchError(error)) throw error;

    const { data: { user } } = await this.supabase.auth.getUser();
    if (!user) throw new Error(NOT_SIGNED_IN);
    return user.id;
  }

  /** Reads user_settings.active_semester_id without creating anything. */
  private async readActiveSemesterId(uid: string): Promise<string | null> {
    const { data, error } = await this.supabase
      .from('user_settings')
      .select('active_semester_id')
      .eq('user_id', uid)
      .maybeSingle();
    if (error) throw error;
    return data?.active_semester_id ?? null;
  }

  /**
   * The semester every course/task/session read and write is scoped to.
   * Self-healing: an account that somehow has none yet, the instant
   * onboarding starts, or an old account mid-migration, gets a blank one
   * created and activated rather than being locked out of adding a course.
   */
  private activeSemesterId(uid: string): Promise<string> {
    if (this.cachedSemesterId && this.cachedSemesterFor === uid) return this.cachedSemesterId;
    const pending = this.resolveActiveSemesterId(uid);
    this.cachedSemesterFor = uid;
    this.cachedSemesterId = pending;
    pending.catch(() => {
      if (this.cachedSemesterId === pending) this.forgetSemester();
    });
    return pending;
  }

  private forgetSemester() {
    this.cachedSemesterId = null;
    this.cachedSemesterFor = null;
  }

  private async resolveActiveSemesterId(uid: string): Promise<string> {
    const existing = await this.readActiveSemesterId(uid);
    if (existing) return existing;
    const created = await this.createSemesterFor(uid, {});
    return created.id;
  }

  // ---- Courses ----
  // Always scoped to the active semester, see getCoursesForSemester for
  // reading a specific (usually past) one instead.

  async getCourses(): Promise<Course[]> {
    const uid = await this.userId();
    return this.getCoursesForSemester(await this.activeSemesterId(uid));
  }

  async getCoursesForSemester(semesterId: string): Promise<Course[]> {
    const uid = await this.userId();
    const { data, error } = await this.supabase
      .from('courses')
      .select('*')
      .eq('user_id', uid)
      .eq('semester_id', semesterId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    // Sorted here rather than in the query: .order('sort_order') would be a
    // hard error against a database that has not run the latest schema, and
    // created_at is already the tie-break the ordering falls back to.
    return sortCourses((data as CourseRow[]).map(rowToCourse));
  }

  async addCourse(input: Omit<Course, 'id' | 'createdAt'>): Promise<Course> {
    const uid = await this.userId();
    const semesterId = await this.activeSemesterId(uid);
    const code = cleanCourseCode(input.code);
    const name = cleanCourseName(input.name);
    if (!code || !name) throw new Error('Course code and name are required');
    const position = await this.nextCoursePosition(uid, semesterId);
    const { data, error } = await this.supabase
      .from('courses')
      .insert({
        user_id: uid,
        semester_id: semesterId,
        code,
        name,
        color: cleanText(input.color, 32) || '#A8B89B',
        tint: input.tint ? cleanText(input.tint, 32) : null,
        weekly_goal_hours: clampWeeklyGoalHours(input.weeklyGoalHours),
        credits: cleanCredits(input.credits),
        section: cleanSection(input.section),
        instructor: cleanInstructor(input.instructor),
        meeting_time: cleanMeetingTime(input.meetingTime),
        // Both of these are omitted entirely when they carry nothing, which
        // is what lets the insert still run against a database that has not
        // re-run supabase/schema.sql: an unmentioned column cannot be
        // rejected as unknown. A new course lands at the bottom of whatever
        // order the student has already arranged.
        ...(position === null ? {} : { sort_order: position }),
        ...(input.assessments?.length
          ? { assessments: sanitizeAssessments(input.assessments) }
          : {}),
      })
      .select()
      .single();
    if (error) throw courseWriteError(error, code);
    return rowToCourse(data as CourseRow);
  }

  /**
   * The position a new course should take, or null when this database has no
   * sort_order column yet. Never throws: a course being added matters, the
   * order it lands in does not.
   */
  private async nextCoursePosition(
    uid: string,
    semesterId: string,
  ): Promise<number | null> {
    const { data, error } = await this.supabase
      .from('courses')
      .select('sort_order')
      .eq('user_id', uid)
      .eq('semester_id', semesterId);
    if (error) return null;
    const rows = (data as { sort_order?: number | null }[] | null) ?? [];
    let top = -1;
    for (const row of rows) {
      if (typeof row.sort_order === 'number' && row.sort_order > top) top = row.sort_order;
    }
    // A semester whose courses all predate the backfill has no positions at
    // all; counting them keeps the newcomer behind them rather than in front.
    return Math.max(top + 1, rows.length);
  }

  async reorderCourses(orderedIds: string[]): Promise<void> {
    if (orderedIds.length === 0) return;
    const uid = await this.userId();
    const results = await Promise.all(
      orderedIds.map((id, index) =>
        this.supabase
          .from('courses')
          .update({ sort_order: index })
          .eq('id', id)
          .eq('user_id', uid),
      ),
    );
    const failure = results.find((result) => result.error)?.error;
    if (failure) {
      throw isMissingOrderColumn(failure)
        ? new Error(COURSE_ORDER_UNAVAILABLE)
        : (failure as unknown as Error);
    }
  }

  async updateCourse(id: string, updates: Partial<Course>): Promise<Course> {
    const uid = await this.userId();
    // Build a snake_case patch
    const patch: Record<string, unknown> = {};
    if (updates.code !== undefined) {
      const code = cleanCourseCode(updates.code);
      if (!code) throw new Error('Course code is required');
      patch.code = code;
    }
    if (updates.name !== undefined) {
      const name = cleanCourseName(updates.name);
      if (!name) throw new Error('Course name is required');
      patch.name = name;
    }
    if (updates.color !== undefined) patch.color = cleanText(updates.color, 32) || '#A8B89B';
    if (updates.assessments !== undefined) patch.assessments = sanitizeAssessments(updates.assessments);
    // `{}` rather than null when there is nothing to say, to match the column
    // default — a null would violate the not-null constraint.
    if (updates.grading !== undefined) patch.grading = sanitizeGrading(updates.grading) ?? {};
    if (updates.tint !== undefined) patch.tint = updates.tint ? cleanText(updates.tint, 32) : null;
    if (updates.weeklyGoalHours !== undefined) {
      patch.weekly_goal_hours = clampWeeklyGoalHours(updates.weeklyGoalHours);
    }
    if (updates.credits !== undefined) patch.credits = cleanCredits(updates.credits);
    if (updates.section !== undefined) patch.section = cleanSection(updates.section);
    if (updates.instructor !== undefined) patch.instructor = cleanInstructor(updates.instructor);
    if (updates.meetingTime !== undefined) patch.meeting_time = cleanMeetingTime(updates.meetingTime);
    if (typeof updates.position === 'number' && Number.isFinite(updates.position)) {
      patch.sort_order = Math.max(0, Math.trunc(updates.position));
    }

    const { data, error } = await this.supabase
      .from('courses')
      .update(patch)
      .eq('id', id)
      .eq('user_id', uid)
      .select()
      .single();
    if (error) throw courseWriteError(error, String(patch.code ?? updates.code ?? ''));
    return rowToCourse(data as CourseRow);
  }

  async deleteCourse(id: string): Promise<void> {
    const uid = await this.userId();
    const { error } = await this.supabase
      .from('courses')
      .delete()
      .eq('id', id)
      .eq('user_id', uid);
    if (error) throw error;
    // DB cascade removes sessions + tasks automatically
  }

  // ---- Sessions ----
  // Always scoped to the active semester. addSession doesn't need to set
  // semester_id itself, supabase/schema.sql's tasks_set_semester_id /
  // sessions_set_semester_id triggers copy it from the course on insert.

  async getSessions(filters?: SessionFilters): Promise<Session[]> {
    const uid = await this.userId();
    const semesterId = await this.activeSemesterId(uid);
    let query = this.supabase
      .from('sessions')
      .select('*')
      .eq('user_id', uid)
      .eq('semester_id', semesterId)
      .order('created_at', { ascending: false });

    if (filters?.courseId) {
      query = query.eq('course_id', filters.courseId);
    }
    if (filters?.dateRange) {
      query = query.gte('date', filters.dateRange[0]).lte('date', filters.dateRange[1]);
    }

    const { data, error } = await query;
    if (error) throw error;
    return this.withSegments(uid, (data as SessionRow[]).map(rowToSession));
  }

  /**
   * The shape of each sitting, read back onto it. See lib/data/segment-rows.
   *
   * A second read rather than a join, for the reason every optional table is
   * read on its own here: a project that has not re-run supabase/schema.sql
   * has no session_segments, and a join would take the whole sessions read
   * down with it. Failing here costs the chains and nothing else; the hours
   * are already in hand and are returned as they are.
   *
   * Segments are written once, straight after their sitting, and never
   * changed, so they are held for the life of the page and only sittings not
   * yet held are asked about: the sessions list is re-read on every screen and
   * every return to the tab, and a term of chains was coming with it each time.
   *
   * Paged, because PostgREST hands back at most its max-rows setting (1000 on
   * a new Supabase project) whatever the query asks for, and a term of daily
   * continuous sittings can pass that. The first page asks for the total so
   * the loop knows when it has everything, and if it stops short anyway, the
   * one chain the cut went through is dropped rather than read half-finished.
   */
  private async withSegments(uid: string, sessions: Session[]): Promise<Session[]> {
    const unread = sessions.filter((s) => !this.segmentRows.has(s.id));
    const held = () => attachSegments(sessions, sessions.flatMap((s) => this.segmentRows.get(s.id) ?? []));
    const from = segmentWindowStart(unread);
    if (!from) return held();
    const rows: unknown[] = [];
    let total = Infinity;
    for (let page = 0; page < SEGMENT_PAGES && rows.length < total; page += 1) {
      const { data, error, count } = await this.supabase
        .from('session_segments')
        .select('*', page === 0 ? { count: 'exact' } : undefined)
        .eq('user_id', uid)
        .gte('started_at', from)
        .order('started_at', { ascending: false })
        .order('id', { ascending: true })
        .range(rows.length, rows.length + SEGMENT_PAGE - 1);
      if (error) {
        console.warn('Sessions loaded without their shape:', error.message);
        return held();
      }
      const got = (data as unknown[] | null) ?? [];
      if (page === 0) total = count ?? (got.length < SEGMENT_PAGE ? got.length : Infinity);
      if (got.length === 0) break;
      rows.push(...got);
    }
    const whole = rows.length >= total;
    const chains = new Map<string, unknown[]>();
    for (const row of whole ? rows : dropCutChain(rows)) {
      const id = (row as { session_id: string }).session_id;
      chains.set(id, [...(chains.get(id) ?? []), row]);
    }
    for (const session of unread) {
      const chain = chains.get(session.id);
      // No rows is only settled once the sitting is old enough that they are
      // not still on their way from the device that logged it.
      const settled = whole && Date.now() - Date.parse(session.createdAt) > SEGMENTS_SETTLED_MS;
      if (chain || settled) this.segmentRows.set(session.id, chain ?? []);
    }
    return attachSegments(sessions, [
      ...sessions.flatMap((s) => this.segmentRows.get(s.id) ?? []),
      ...unread.filter((s) => !this.segmentRows.has(s.id)).flatMap((s) => chains.get(s.id) ?? []),
    ]);
  }

  async getSessionsForSemester(semesterId: string): Promise<Session[]> {
    const uid = await this.userId();
    const { data, error } = await this.supabase
      .from('sessions')
      .select('*')
      .eq('user_id', uid)
      .eq('semester_id', semesterId)
      .order('date', { ascending: false });
    if (error) throw error;
    return (data as SessionRow[]).map(rowToSession);
  }

  async addSession(input: Omit<Session, 'id' | 'createdAt'>): Promise<Session> {
    if (!isLoggableDuration(input.durationSeconds)) {
      throw new Error('Session duration must be greater than zero');
    }
    const courseId = cleanText(input.courseId, 80);
    if (!courseId) throw new Error('Course is required');
    const uid = await this.userId();
    const segments = sanitizeSegments(input.segments);
    const breakSeconds = segments.length
      ? totalBreakSeconds(segments)
      : clampSessionSeconds(input.breakSeconds ?? 0);
    const practice = cleanScore(input.score, input.scoreOutOf);
    const row = {
      user_id: uid,
      course_id: courseId,
      task_id: input.taskId ? cleanText(input.taskId, 80) : null,
      date: requireIsoDate(input.date, 'Session date'),
      duration_seconds: clampSessionSeconds(input.durationSeconds),
      note: cleanSessionNote(input.note),
      // Omitted entirely when the sitting took no breaks, for the same
      // reason courses.sort_order is: an unmentioned column cannot be
      // rejected as unknown, so a plain session still writes exactly the
      // insert it always did against a database that has not re-run
      // supabase/schema.sql.
      ...(breakSeconds > 0 ? { break_seconds: breakSeconds } : {}),
      // Named only on a sitting closed for the reader, for the same reason.
      ...(cleanRecovery(input.recovery) ? { recovery: cleanRecovery(input.recovery) } : {}),
    };
    const sittingId = input.sittingId ? cleanText(input.sittingId, 80) : '';
    const insertOnce = (values: Record<string, unknown>) =>
      this.supabase.from('sessions').insert(values).select().single();
    // The timer's sitting id rides along on every insert, and a database
    // without the column takes the sitting without it, as for the rest.
    const insert = async (values: Record<string, unknown>) => {
      if (!sittingId) return insertOnce(values);
      const first = await insertOnce({ ...values, sitting_id: sittingId });
      if (first.error && isMissingColumn(first.error) && first.error.message?.includes('sitting_id')) {
        return insertOnce(values);
      }
      return first;
    };
    // Same again for a practice score, named only when there is one.
    let { data, error } = await insert(
      practice ? { ...row, score: practice.score, score_out_of: practice.outOf } : row,
    );
    // And when there is one but the database has nowhere to put it yet, or
    // its check refuses the pair, the sitting is written without it rather
    // than not at all: the hours are the record, the score is commentary on
    // them. Each of those aborts the insert whole, so this cannot write the
    // sitting twice. The caller sees the score missing from what comes back.
    if (error && practice && (isMissingColumn(error) || error.code === '23514')) {
      console.warn('The practice score was not kept. Run the latest supabase/schema.sql once.');
      ({ data, error } = await insert(row));
    }
    // A database without sessions.recovery keeps the hours without the
    // reason: the sitting is the record, the reason commentary on it.
    if (error && 'recovery' in row && isMissingColumn(error)) {
      const { recovery: _dropped, ...plain } = row as typeof row & { recovery?: string };
      void _dropped;
      ({ data, error } = await insert(practice ? { ...plain, score: practice.score, score_out_of: practice.outOf } : plain));
      if (error && practice && (isMissingColumn(error) || error.code === '23514')) ({ data, error } = await insert(plain));
    }
    // Already logged. The same words and the same length are this save
    // arriving twice, from a try whose answer never came back, and that is
    // saved. Anything else was logged from another device's sheet, and which
    // one stands is for the reader to say.
    if (error && error.code === '23505' && sittingId) {
      const { data: existing } = await this.supabase
        .from('sessions')
        .select('*')
        .eq('user_id', uid)
        .eq('sitting_id', sittingId)
        .maybeSingle();
      if (existing) {
        const logged = rowToSession(existing as SessionRow);
        const same =
          logged.durationSeconds === row.duration_seconds &&
          (logged.note ?? '') === (row.note ?? '') &&
          (!practice || logged.score === practice.score);
        if (same) return logged;
        throw new AlreadyLoggedError(logged);
      }
    }
    if (error) throw error;
    const session = rowToSession(data as SessionRow);

    // The hours are what must not be lost, so the sitting is written first
    // and a failure to record its shape afterwards does not undo it. Same
    // reasoning as ticking the task off after the log in
    // PendingSessionLogSheet: one of these is the record, the other is
    // commentary on it.
    if (segments.length > 0) {
      const { error: segmentError } = await this.supabase.from('session_segments').insert(
        segments.map((segment) => ({
          user_id: uid,
          session_id: session.id,
          kind: segment.kind,
          ordinal: segment.ordinal,
          started_at: segment.startedAt,
          seconds: segment.seconds,
          target_seconds: segment.targetSeconds,
          // Mentioned only when there is one, so the insert still runs
          // against a project that ran the first version of the schema
          // script, before the column existed.
          ...(segment.note ? { note: segment.note } : {}),
        })),
      );
      if (segmentError) {
        // Also where a project that has not re-run supabase/schema.sql lands,
        // since session_segments will not be there. The hours are saved
        // either way; only the shape of the sitting is lost.
        console.error('Failed to record the shape of the session:', segmentError);
      } else {
        return { ...session, segments };
      }
    }
    return session;
  }

  async deleteSession(id: string): Promise<void> {
    const uid = await this.userId();
    const { error } = await this.supabase
      .from('sessions')
      .delete()
      .eq('id', id)
      .eq('user_id', uid);
    if (error) throw error;
  }

  // ---- Tasks ----
  // Always scoped to the active semester, see the Sessions comment above,
  // the same trigger keeps tasks.semester_id in sync.

  async getTasks(filters?: TaskFilters): Promise<Task[]> {
    const uid = await this.userId();
    const semesterId = await this.activeSemesterId(uid);
    let query = this.supabase
      .from('tasks')
      .select('*')
      .eq('user_id', uid)
      .eq('semester_id', semesterId)
      .order('created_at', { ascending: true });

    if (filters?.courseId) {
      query = query.eq('course_id', filters.courseId);
    }
    if (typeof filters?.completed === 'boolean') {
      query = query.eq('completed', filters.completed);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data as TaskRow[]).map(rowToTask);
  }

  async addTask(
    input: Omit<Task, 'id' | 'createdAt' | 'completed' | 'completedAt'>,
  ): Promise<Task> {
    const uid = await this.userId();
    const courseId = cleanText(input.courseId, 80);
    const title = cleanTaskTitle(input.title);
    if (!courseId) throw new Error('Course is required');
    if (!title) throw new Error('Task title is required');
    const { data, error } = await this.supabase
      .from('tasks')
      .insert({
        user_id: uid,
        course_id: courseId,
        title,
        description: cleanText(input.description ?? '', 5000),
        subtasks: sanitizeSubtasks(input.subtasks),
        due_date: cleanOptionalDate(input.dueDate),
        priority: input.priority === 'high' ? 'high' : 'normal',
        ...taskExtras(input),
      })
      .select()
      .single();
    if (error) throw error;
    return rowToTask(data as TaskRow);
  }

  async updateTask(id: string, updates: Partial<Task>): Promise<Task> {
    const uid = await this.userId();
    const patch: Record<string, unknown> = {};
    if (updates.courseId !== undefined) {
      const courseId = cleanText(updates.courseId, 80);
      if (!courseId) throw new Error('Course is required');
      patch.course_id = courseId;
    }
    if (updates.title !== undefined) {
      const title = cleanTaskTitle(updates.title);
      if (!title) throw new Error('Task title is required');
      patch.title = title;
    }
    if (updates.description !== undefined) patch.description = cleanText(updates.description, 5000);
    if (updates.subtasks !== undefined) patch.subtasks = sanitizeSubtasks(updates.subtasks);
    if (updates.dueDate !== undefined) patch.due_date = cleanOptionalDate(updates.dueDate);
    if (updates.priority !== undefined) patch.priority = updates.priority === 'high' ? 'high' : 'normal';
    if (updates.completed !== undefined) {
      patch.completed = updates.completed;
      patch.completed_at = updates.completed ? new Date().toISOString() : null;
      // Reopened, it is no longer finished any way at all.
      if (!updates.completed) patch.completed_via = null;
    }
    if (updates.completedAt !== undefined) patch.completed_at = updates.completedAt;
    if (updates.completedVia !== undefined) {
      patch.completed_via = cleanCompletedVia(updates.completedVia, updates.completed ?? true);
    }
    if (updates.kind !== undefined) patch.kind = cleanKind(updates.kind);
    if (updates.weight !== undefined) patch.weight = cleanWeight(updates.weight);
    if (updates.pages !== undefined) patch.pages = cleanPages(updates.pages);

    const write = (values: Record<string, unknown>) =>
      this.supabase.from('tasks').update(values).eq('id', id).eq('user_id', uid).select().single();
    // A task moved to another course leaves its place in the old one behind:
    // a position means nothing among another course's tasks, so it goes to
    // the bottom of its new list. Without the column there is no place to
    // leave, and the move is written without it.
    let { data, error } = await write(patch.course_id ? { ...patch, sort_order: null } : patch);
    if (error && patch.course_id && isMissingOrderColumn(error)) ({ data, error } = await write(patch));
    // A database without completed_via: a tick, a reopen or a session's
    // "mark done" is still the tick it always was, so it goes through without
    // the column. A skip written as a tick would be a lie in every figure the
    // app reads off ticks, so that one refuses instead.
    if (error && 'completed_via' in patch && isMissingColumn(error)) {
      if (patch.completed_via === 'skip') throw new Error(SKIP_UNAVAILABLE);
      const { completed_via: _unused, ...rest } = patch;
      void _unused;
      ({ data, error } = await write(rest));
    }
    if (error) throw error;
    return rowToTask(data as TaskRow);
  }

  async reorderTasks(orderedIds: string[]): Promise<void> {
    if (orderedIds.length === 0) return;
    const uid = await this.userId();
    const results = await Promise.all(
      orderedIds.map((id, index) =>
        this.supabase
          .from('tasks')
          .update({ sort_order: index })
          .eq('id', id)
          .eq('user_id', uid),
      ),
    );
    const failure = results.find((result) => result.error)?.error;
    if (failure) {
      throw isMissingOrderColumn(failure)
        ? new Error(TASK_ORDER_UNAVAILABLE)
        : (failure as unknown as Error);
    }
  }

  async deleteTask(id: string): Promise<void> {
    const uid = await this.userId();
    const { error } = await this.supabase
      .from('tasks')
      .delete()
      .eq('id', id)
      .eq('user_id', uid);
    if (error) throw error;
  }

  // ---- Recall ----
  // Scoped to the active semester like everything else. recall_items gets its
  // semester_id from the course through the same trigger tasks and sessions
  // use, so a write never has to know which term it is in.

  async getRecall(): Promise<RecallRecords> {
    const uid = await this.userId();
    const semesterId = await this.activeSemesterId(uid);
    const { data, error } = await this.supabase
      .from('recall_items')
      .select('*')
      .eq('user_id', uid)
      .eq('semester_id', semesterId);
    if (error) {
      // Finished readings can still be read off the tasks without the table;
      // it is only an answer that has nowhere to go.
      if (isMissingRecall(error)) return { records: [], available: false };
      throw error;
    }
    return { records: (data as RecallRow[]).map(rowToRecall), available: true };
  }

  async saveRecall(input: RecallRecordInput): Promise<RecallRecord> {
    const uid = await this.userId();
    const key = cleanRecallKey(input.key);
    const courseId = cleanText(input.courseId, 80);
    const prompt = cleanRecallPrompt(input.prompt);
    if (!key || !courseId || !prompt) {
      throw new Error('A kept thing needs a course and something to recall.');
    }
    // One row per key per person, written whole. The history is sent as the
    // whole document rather than appended to in the database, which is the
    // same trade subtasks makes: it is only ever read and written with its
    // item, and two devices answering the same thing in the same minute is
    // not a case worth a stored procedure.
    const { data, error } = await this.supabase
      .from('recall_items')
      .upsert(
        {
          user_id: uid,
          course_id: courseId,
          item_key: key,
          prompt,
          source: cleanRecallSource(input.source),
          ref: input.ref ? cleanText(input.ref, 200) : null,
          history: sanitizeRecallHistory(input.history),
          let_go: Boolean(input.letGo),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,item_key' },
      )
      .select()
      .single();
    if (error) throw recallWriteError(error);
    return rowToRecall(data as RecallRow);
  }

  async keepRecall(inputs: RecallRecordInput[]): Promise<RecallRecord[]> {
    const uid = await this.userId();
    const rows = inputs.map((input) => {
      const key = cleanRecallKey(input.key);
      const courseId = cleanText(input.courseId, 80);
      const prompt = cleanRecallPrompt(input.prompt);
      if (!key || !courseId || !prompt) {
        throw new Error('A kept thing needs a course and something to recall.');
      }
      return {
        user_id: uid,
        course_id: courseId,
        item_key: key,
        prompt,
        source: cleanRecallSource(input.source),
        ref: input.ref ? cleanText(input.ref, 200) : null,
        history: sanitizeRecallHistory(input.history),
        let_go: false,
      };
    });
    if (rows.length === 0) return [];

    // New keys become rows; a key already there is left exactly as it is,
    // answers and all, and comes back only with the rows actually inserted.
    const { data: inserted, error } = await this.supabase
      .from('recall_items')
      .upsert(rows, { onConflict: 'user_id,item_key', ignoreDuplicates: true })
      .select();
    if (error) throw recallWriteError(error);
    const saved = (inserted as RecallRow[]).map(rowToRecall);

    // The ones that were already there are brought back if they had been let
    // go. Nothing else about them changes.
    const fresh = new Set(saved.map((record) => record.key));
    const existing = rows.map((row) => row.item_key).filter((key) => !fresh.has(key));
    if (existing.length > 0) {
      const { data: revived, error: reviveError } = await this.supabase
        .from('recall_items')
        .update({ let_go: false, updated_at: new Date().toISOString() })
        .eq('user_id', uid)
        .in('item_key', existing)
        .select();
      if (reviveError) throw recallWriteError(reviveError);
      saved.push(...(revived as RecallRow[]).map(rowToRecall));
    }
    return saved;
  }

  async deleteRecall(key: string): Promise<void> {
    const uid = await this.userId();
    const { error } = await this.supabase
      .from('recall_items')
      .delete()
      .eq('user_id', uid)
      .eq('item_key', cleanRecallKey(key));
    if (error) throw recallWriteError(error);
  }

  // ---- Semesters ----

  async getActiveSemester(): Promise<Semester | null> {
    const uid = await this.userId();
    const activeId = await this.readActiveSemesterId(uid);
    if (!activeId) return null;
    const { data, error } = await this.supabase
      .from('semesters')
      .select('*')
      .eq('id', activeId)
      .eq('user_id', uid)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return rowToSemester(data as SemesterRow, activeId);
  }

  async getSemesters(): Promise<Semester[]> {
    const uid = await this.userId();
    const [{ data: rows, error }, activeId] = await Promise.all([
      this.supabase
        .from('semesters')
        .select('*')
        .eq('user_id', uid)
        .order('created_at', { ascending: false }),
      this.readActiveSemesterId(uid),
    ]);
    if (error) throw error;
    return (rows as SemesterRow[]).map((r) => rowToSemester(r, activeId));
  }

  /**
   * Shared by createSemester and the self-healing fallback in
   * activeSemesterId, the latter must not go through the public
   * createSemester (which re-resolves uid via userId()) while already
   * holding it.
   */
  private async createSemesterFor(uid: string, input: NewSemesterInput): Promise<Semester> {
    const label = cleanText(input.label ?? '', 60) || seasonLabel();
    const { data, error } = await this.supabase
      .from('semesters')
      .insert({
        user_id: uid,
        label,
        start_date: cleanOptionalDate(input.startDate ?? null),
        end_date: cleanOptionalDate(input.endDate ?? null),
      })
      .select()
      .single();
    if (error) throw error;
    const created = data as SemesterRow;

    const { error: settingsError } = await this.supabase.from('user_settings').upsert(
      { user_id: uid, active_semester_id: created.id, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' },
    );
    if (settingsError) throw settingsError;
    this.rememberSemester(uid, created.id);

    return rowToSemester(created, created.id);
  }

  async createSemester(input: NewSemesterInput): Promise<Semester> {
    const uid = await this.userId();
    return this.createSemesterFor(uid, input);
  }

  async updateSemesterDates(id: string, startDate: string, endDate: string): Promise<Semester> {
    const uid = await this.userId();
    const [{ data, error }, activeId] = await Promise.all([
      this.supabase
        .from('semesters')
        .update({
          start_date: cleanOptionalDate(startDate),
          end_date: cleanOptionalDate(endDate),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('user_id', uid)
        .select()
        .single(),
      this.readActiveSemesterId(uid),
    ]);
    if (error) throw error;
    return rowToSemester(data as SemesterRow, activeId);
  }

  async deleteSemester(id: string): Promise<void> {
    const uid = await this.userId();
    const [{ data: rows, error: semestersError }, activeId] = await Promise.all([
      this.supabase
        .from('semesters')
        .select('id')
        .eq('user_id', uid)
        .order('created_at', { ascending: false }),
      this.readActiveSemesterId(uid),
    ]);
    if (semestersError) throw semestersError;

    const semesters = (rows ?? []) as Array<{ id: string }>;
    if (!semesters.some((semester) => semester.id === id)) {
      throw new Error('Semester not found.');
    }
    const nextActive = semesters.find((semester) => semester.id !== id) ?? null;
    if (!nextActive) {
      throw new Error('Start another semester before deleting your only semester.');
    }

    // The schema cascades this delete to the semester's courses, tasks, and
    // sessions. When removing the active semester, preserve a usable active
    // term by switching to the newest remaining one first.
    if (activeId === id) {
      const { error: settingsError } = await this.supabase.from('user_settings').upsert(
        { user_id: uid, active_semester_id: nextActive.id, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' },
      );
      if (settingsError) throw settingsError;
      this.rememberSemester(uid, nextActive.id);
    }

    const { error } = await this.supabase
      .from('semesters')
      .delete()
      .eq('id', id)
      .eq('user_id', uid);
    if (error) throw error;
  }

  // ---- Onboarding ----

  async isOnboardingComplete(): Promise<boolean> {
    const uid = await this.userId();
    const { data, error } = await this.supabase
      .from('user_settings')
      .select('onboarding_complete')
      .eq('user_id', uid)
      .maybeSingle();
    if (error) throw error;
    return data?.onboarding_complete ?? false;
  }

  async setOnboardingComplete(): Promise<void> {
    const uid = await this.userId();
    const { error } = await this.supabase.from('user_settings').upsert(
      {
        user_id: uid,
        onboarding_complete: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
    if (error) throw error;
  }

  /**
   * A list whose rows each carry one large column, without fetching that
   * column again for rows that have not changed. Every writer of it moves
   * updated_at (the app, and the connector's update_note; a quiz's questions
   * are never rewritten), so id and updated_at say whether the copy held is
   * still the row's. The small columns are read fresh every time.
   *
   * The first read of a page takes everything at once, as does a database
   * too old to have one of the columns named here.
   */
  private async listWithBodies<Row extends { id: string; updated_at: string }>(
    table: 'notes' | 'quizzes',
    uid: string,
    order: 'created_at' | 'updated_at',
    body: keyof Row & string,
    light: string,
    held: Bodies,
  ): Promise<{ data: Row[]; error: null } | { data: null; error: { code?: string; message?: string } }> {
    const list = (columns: string) =>
      this.supabase.from(table).select(columns).eq('user_id', uid).order(order, { ascending: false });

    if (held.size > 0) {
      const slim = await list(light);
      if (!slim.error) {
        const rows = slim.data as unknown as Row[];
        const changed = rows.filter((r) => held.get(r.id)?.at !== r.updated_at).map((r) => r.id);
        // In slices, so a shelf that changed all at once does not make an
        // address too long to send.
        for (let i = 0; i < changed.length; i += 100) {
          const read = await this.supabase
            .from(table)
            .select(`id, updated_at, ${body}`)
            .eq('user_id', uid)
            .in('id', changed.slice(i, i + 100));
          if (read.error) return { data: null, error: read.error };
          for (const row of read.data as unknown as Row[]) held.set(row.id, { at: row.updated_at, value: row[body] });
        }
        // A row deleted between the two reads has no body, and is left out.
        return { data: rows.flatMap((r) => (held.has(r.id) ? [{ ...r, [body]: held.get(r.id)!.value }] : [])), error: null };
      }
    }

    const full = await list('*');
    if (full.error) return { data: null, error: full.error };
    const rows = full.data as unknown as Row[];
    for (const row of rows) held.set(row.id, { at: row.updated_at, value: row[body] });
    return { data: rows, error: null };
  }

  // ---- User settings ----

  async getUserSettings(): Promise<UserSettings | null> {
    const uid = await this.userId();
    const { data, error } = await this.supabase
      .from('user_settings')
      .select('display_name, daily_goal_hours, avatar_url')
      .eq('user_id', uid)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      displayName: cleanDisplayName(data.display_name ?? ''),
      dailyGoalHours: clampDailyGoalHours(data.daily_goal_hours ?? 4),
      avatarUrl: cleanAvatarUrl(data.avatar_url ?? ''),
    };
  }

  async updateUserSettings(settings: Partial<UserSettings>): Promise<void> {
    const uid = await this.userId();
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (settings.displayName !== undefined) patch.display_name = cleanDisplayName(settings.displayName);
    if (settings.dailyGoalHours !== undefined) {
      patch.daily_goal_hours = clampDailyGoalHours(settings.dailyGoalHours);
    }
    if (settings.avatarUrl !== undefined) patch.avatar_url = assertAvatarUrl(settings.avatarUrl);

    const { error } = await this.supabase.from('user_settings').upsert(
      { user_id: uid, ...patch },
      { onConflict: 'user_id' },
    );
    if (error) throw error;
  }

  async readDayEnd(): Promise<number | null> {
    const { data: { session } } = await this.supabase.auth.getSession();
    const uid = session?.user?.id;
    if (!uid) return null;
    const { data, error } = await this.supabase
      .from('user_settings')
      .select('day_ending_hour')
      .eq('user_id', uid)
      .maybeSingle();
    // No column yet, on a project that has not re-run schema.sql.
    if (error && ['PGRST204', '42703'].includes(error.code ?? '')) return null;
    if (error) throw error;
    return cleanDayEndingHour((data as { day_ending_hour?: unknown } | null)?.day_ending_hour ?? 0);
  }

  async recordClock(clock: { timeZone: string; dayEndingHour?: number }): Promise<void> {
    // The session only, never getUser: this runs on every signed-in load and
    // a signed-out visitor should cost nothing at all.
    const { data: { session } } = await this.supabase.auth.getSession();
    const uid = session?.user?.id;
    if (!uid) return;
    const timeZone = cleanTimeZone(clock.timeZone);
    // Written when it changes, not on every load. Keyed by account too, so a
    // second account signing in on the same device still gets its own row.
    const key = `${uid}|${timeZone}`;
    let zoneKnown = !timeZone;
    try {
      zoneKnown ||= window.localStorage.getItem(CLOCK_KEY) === key;
    } catch { /* private mode: write it, it is one small row */ }
    if (zoneKnown && clock.dayEndingHour === undefined) return;
    const { error } = await this.supabase.from('user_settings').upsert(
      {
        user_id: uid,
        ...(timeZone ? { time_zone: timeZone } : {}),
        ...(clock.dayEndingHour === undefined
          ? {}
          : { day_ending_hour: cleanDayEndingHour(clock.dayEndingHour) }),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
    // A project that has not re-run schema.sql has no columns for it. The
    // connector falls back to UTC there, exactly as before, so say nothing.
    if (error && !['PGRST204', '42703'].includes(error.code ?? '')) throw error;
    if (error || !timeZone) return;
    try {
      window.localStorage.setItem(CLOCK_KEY, key);
    } catch { /* nothing to remember it in; the next load writes it again */ }
  }

  async readLiveSitting(): Promise<unknown> {
    const { data: { session } } = await this.supabase.auth.getSession();
    const uid = session?.user?.id;
    if (!uid) return null;
    const { data, error } = await this.supabase
      .from('user_settings')
      .select('live_sitting')
      .eq('user_id', uid)
      .maybeSingle();
    if (error) return null;
    return (data as { live_sitting?: unknown } | null)?.live_sitting ?? null;
  }

  async recordLiveSitting(snapshot: LiveSittingSnapshot | null): Promise<void> {
    const { data: { session } } = await this.supabase.auth.getSession();
    const uid = session?.user?.id;
    if (!uid) return;
    const { error } = await this.supabase.from('user_settings').upsert(
      { user_id: uid, live_sitting: snapshot },
      { onConflict: 'user_id' },
    );
    // A project that has not re-run schema.sql has no column for it, and the
    // connector simply sees no sitting on the clock, as it always did.
    if (error && !['PGRST204', '42703'].includes(error.code ?? '')) throw error;
  }

  // ---- Notes ----
  // Not semester-scoped: a note belongs to the student, and to a course only
  // loosely. The table is read with `*` so a column added later cannot break
  // a project that has not caught up.

  async getNotes(): Promise<StudyNotes> {
    const uid = await this.userId();
    const { data, error } = await this.listWithBodies<NoteRow>(
      'notes', uid, 'updated_at', 'markdown',
      'id, course_id, title, checks, source, task_id, reads, created_at, updated_at',
      this.noteBodies,
    );
    if (error) {
      if (isMissingRecall(error)) return { notes: [], available: false };
      throw error;
    }
    return { notes: data.map(rowToNote), available: true };
  }

  async saveNote(input: StudyNoteInput): Promise<StudyNote> {
    const uid = await this.userId();
    const markdown = cleanNoteMarkdown(input.markdown);
    if (!markdown.trim()) throw new Error('A note needs something in it.');
    const row: Record<string, unknown> = {
      user_id: uid,
      title: cleanNoteTitle(input.title, markdown),
      markdown,
      updated_at: new Date().toISOString(),
    };
    if (input.courseId !== undefined) row.course_id = input.courseId || null;
    if (input.source) row.source = input.source;
    if (input.checks) row.checks = cleanChecks(input.checks);
    if (input.taskId !== undefined) row.task_id = input.taskId || null;
    if (input.reads) row.reads = cleanReads(input.reads);
    if (input.createdAt) row.created_at = input.createdAt;
    if (input.id) row.id = input.id;
    const query = input.id
      ? this.supabase.from('notes').upsert(row, { onConflict: 'id' })
      : this.supabase.from('notes').insert(row);
    const { data, error } = await query.select().single();
    if (error) {
      if (isMissingRecall(error)) throw new Error(NOTES_UNAVAILABLE);
      if (error.code === '23503') throw new Error('That course is not there any more.');
      throw error;
    }
    return rowToNote(data as NoteRow);
  }

  async setNoteChecks(id: string, checks: Record<string, NoteCheckResult>): Promise<void> {
    const uid = await this.userId();
    const { error } = await this.supabase
      .from('notes')
      .update({ checks: cleanChecks(checks) })
      .eq('id', id)
      .eq('user_id', uid);
    if (error) throw isMissingRecall(error) ? new Error(NOTES_UNAVAILABLE) : error;
  }

  async setNoteStudy(id: string, patch: { taskId?: string | null; courseId?: string | null }): Promise<void> {
    const uid = await this.userId();
    const row: Record<string, unknown> = {};
    if (patch.taskId !== undefined) row.task_id = patch.taskId || null;
    if (patch.courseId !== undefined) row.course_id = patch.courseId || null;
    if (!Object.keys(row).length) return;
    const { error } = await this.supabase.from('notes').update(row).eq('id', id).eq('user_id', uid);
    if (error) {
      if (isMissingRecall(error)) throw new Error(NOTE_STUDY_UNAVAILABLE);
      if (error.code === '23503') throw new Error('That task is not there any more.');
      throw error;
    }
  }

  async setNoteReads(id: string, reads: NoteRead[]): Promise<void> {
    const uid = await this.userId();
    const { error } = await this.supabase
      .from('notes')
      .update({ reads: cleanReads(reads) })
      .eq('id', id)
      .eq('user_id', uid);
    if (error) throw isMissingRecall(error) ? new Error(NOTE_STUDY_UNAVAILABLE) : error;
  }

  async deleteNote(id: string): Promise<void> {
    const uid = await this.userId();
    const { error } = await this.supabase.from('notes').delete().eq('id', id).eq('user_id', uid);
    if (error) throw error;
  }

  // ---- Quizzes ----
  // Written by the connector; the app reads them and adds attempts.

  async getQuizzes(): Promise<Quizzes> {
    const uid = await this.userId();
    const { data, error } = await this.listWithBodies<QuizRow>(
      'quizzes', uid, 'created_at', 'questions',
      'id, course_id, task_id, note_id, title, context, attempts, timer_minutes, created_at, updated_at',
      this.quizBodies,
    );
    if (error) {
      if (isMissingRecall(error)) return { quizzes: [], available: false };
      throw error;
    }
    return { quizzes: data.map(rowToQuiz), available: true };
  }

  async addQuizAttempt(id: string, attempt: QuizAttempt): Promise<QuizAttempt[]> {
    const uid = await this.userId();
    const { data, error: readError } = await this.supabase
      .from('quizzes')
      .select('attempts')
      .eq('id', id)
      .eq('user_id', uid)
      .maybeSingle();
    if (readError) throw isMissingRecall(readError) ? new Error(QUIZZES_UNAVAILABLE) : readError;
    if (!data) throw new Error('That quiz is not there any more.');
    const attempts = cleanAttempts([...cleanAttempts(data.attempts), attempt]);
    const { error } = await this.supabase
      .from('quizzes')
      .update({ attempts, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', uid);
    if (error) throw isMissingRecall(error) ? new Error(QUIZZES_UNAVAILABLE) : error;
    return attempts;
  }

  async deleteQuiz(id: string): Promise<void> {
    const uid = await this.userId();
    const { error } = await this.supabase.from('quizzes').delete().eq('id', id).eq('user_id', uid);
    if (error) throw error;
  }

  // ---- Weak points ----
  // Written by the connector; the app reads them, ticks them fixed, and deletes them.

  async getWeakPoints(): Promise<WeakPoints> {
    const uid = await this.userId();
    const { data, error } = await this.supabase
      .from('weak_points')
      .select('*')
      .eq('user_id', uid)
      .order('times_missed', { ascending: false })
      .order('last_seen_at', { ascending: false });
    if (error) {
      if (isMissingRecall(error)) return { weakPoints: [], available: false };
      throw error;
    }
    return { weakPoints: (data as WeakPointRow[]).map(rowToWeakPoint), available: true };
  }

  async setWeakPointStatus(id: string, status: WeakPointStatus): Promise<void> {
    const uid = await this.userId();
    const { error } = await this.supabase
      .from('weak_points')
      .update({ status, fixed_at: status === 'fixed' ? new Date().toISOString() : null })
      .eq('id', id)
      .eq('user_id', uid);
    if (error) throw isMissingRecall(error) ? new Error(WEAK_POINTS_UNAVAILABLE) : error;
  }

  async deleteWeakPoint(id: string): Promise<void> {
    const uid = await this.userId();
    const { error } = await this.supabase.from('weak_points').delete().eq('id', id).eq('user_id', uid);
    if (error) throw isMissingRecall(error) ? new Error(WEAK_POINTS_UNAVAILABLE) : error;
  }

  // ---- Deleted by the connector ----

  async getDeletedItems(): Promise<DeletedItem[]> {
    const uid = await this.userId();
    const oldest = new Date(Date.now() - DELETED_KEPT_DAYS * 86_400_000).toISOString();
    // The copies past their time go too, so none waits for the next delete.
    const [{ data, error }] = await Promise.all([
      this.supabase
        .from('deleted_items')
        .select('id, kind, title, course_code, deleted_at')
        .eq('user_id', uid)
        .gt('deleted_at', oldest)
        .order('deleted_at', { ascending: false }),
      this.supabase.from('deleted_items').delete().eq('user_id', uid).lte('deleted_at', oldest),
    ]);
    if (error) {
      // Not run yet on this project: nothing has been kept, and nothing is wrong.
      if (['PGRST205', '42P01'].includes(error.code)) return [];
      throw error;
    }
    return data.flatMap((row) =>
      isDeletedKind(row.kind)
        ? [{ id: row.id, kind: row.kind, title: row.title, courseCode: row.course_code, deletedAt: row.deleted_at }]
        : [],
    );
  }

  async restoreDeletedItem(id: string): Promise<void> {
    await restoreDeleted(this.supabase, await this.userId(), id);
  }

  // ---- Dev / debugging ----

  async resetAll(): Promise<void> {
    const uid = await this.userId();
    // Delete in FK-safe order, stopping at the first that fails: reported as
    // done with rows still there, the planner looked empty and then refilled.
    // The settings row goes last, so a reset that stopped can be run again.
    // A project without one of the later tables simply skips it.
    for (const table of [
      'deleted_items', 'recall_items', 'weak_points', 'quizzes', 'notes',
      'sessions', 'tasks', 'courses', 'semesters', 'user_settings',
    ]) {
      const { error } = await this.supabase.from(table).delete().eq('user_id', uid);
      if (error && !isMissingRecall(error)) throw error;
    }
    // The time zone went with the settings row, so it has to be sent again.
    try {
      window.localStorage.removeItem(CLOCK_KEY);
    } catch { /* private mode: it was never remembered */ }
    // The remembered semester id now names a row that is gone. The next read
    // re-reads, finds nothing, and the self-healing path makes a fresh term.
    this.forgetSemester();
  }

  async deleteAccount(): Promise<void> {
    // A SECURITY DEFINER function in the schema, because removing a row from
    // auth.users is the one thing RLS alone cannot express. It deletes
    // auth.uid() and nothing else, and the FK cascades do the rest.
    const { error } = await this.supabase.rpc('delete_own_account');
    if (error) throw new Error(error.message || 'Could not delete the account.');
    this.forget();
    await this.supabase.auth.signOut();
  }
}
