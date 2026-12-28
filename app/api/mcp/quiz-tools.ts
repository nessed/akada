import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { FEEDBACK_MAX, LETTERS, bestSitting, QUIZ_FORMAT_RULES, QUIZ_TEXT_MAX, cleanAttempts, cleanQuestions, isWritten, parseQuiz, writtenTally } from '@/lib/quiz/format';
import type { QuizAttempt, QuizQuestion, QuizWrittenMark } from '@/lib/data/types';
import { mcpSupabase } from './_shared';
import {
  COURSE_NOT_THEIRS,
  idParam,
  queryFailed as reportFailure,
  result,
  toolCrashed,
  toolError,
  untilWritten,
  quizUrl,
  type AuthenticatedToken,
  type McpSupabaseClient,
  type QueryFailure,
} from './_tool-kit';

/**
 * The quiz tools. An assistant that has the student's book or notes in front
 * of it writes a multiple-choice quiz in the text format QUIZ_FORMAT_RULES
 * sets, sends it here, and it lands on the Study screen filed under the
 * course, and the task or note it tests. The student takes it in Akada; the
 * marks come back through get_quiz. Kept out of route.ts, which only
 * registers them.
 */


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



const QUIZZES_NOT_SET_UP =
  'Quizzes are not set up in this Akada database yet. The student needs to run the latest supabase/schema.sql once.';

function queryFailed(tool: string, step: string, error: QueryFailure, message: string) {
  return reportFailure(tool, step, error, message, QUIZZES_NOT_SET_UP);
}

type Ref = { id: string; label: string };

async function lookup(supabase: McpSupabaseClient, userId: string, table: 'courses' | 'tasks' | 'notes', ids: string[]) {
  const map = new Map<string, Ref>();
  const wanted = [...new Set(ids.filter(Boolean))];
  if (!wanted.length) return map;
  const columns = table === 'courses' ? 'id, code' : 'id, title';
  const { data } = await supabase.from(table).select(columns).eq('user_id', userId).in('id', wanted);
  for (const row of (data ?? []) as unknown as Record<string, string>[]) map.set(row.id, { id: row.id, label: row.code ?? row.title });
  return map;
}

function summary(row: QuizRow, refs: { courses: Map<string, Ref>; tasks: Map<string, Ref>; notes: Map<string, Ref> }) {
  const questions = cleanQuestions(row.questions);
  const attempts = cleanAttempts(row.attempts);
  const last = attempts[attempts.length - 1];
  const best = bestSitting(attempts);
  const mcqCount = questions.filter((q) => !isWritten(q)).length;
  const written = questions.length - mcqCount;
  const tally = last ? writtenTally(questions, last) : null;
  return {
    id: row.id,
    title: row.title,
    context: row.context || null,
    course: row.course_id ? { id: row.course_id, code: refs.courses.get(row.course_id)?.label ?? null } : null,
    task: row.task_id ? { id: row.task_id, title: refs.tasks.get(row.task_id)?.label ?? null } : null,
    note: row.note_id ? { id: row.note_id, title: refs.notes.get(row.note_id)?.label ?? null } : null,
    questions: questions.length,
    multiple_choice: mcqCount,
    written,
    timer_minutes: row.timer_minutes ?? null,
    attempts: attempts.length,
    last_score: last && mcqCount ? `${last.score}/${last.total}` : null,
    best_score: best && mcqCount ? `${best.score}/${best.total}` : null,
    last_written: tally && written ? { marked: `${tally.score}/${tally.outOf}`, awaiting_marking: tally.pending, possible: tally.possible } : null,
    awaiting_marking: !!tally && tally.pending > 0,
    created_at: row.created_at,
    url: quizUrl(row.id),
  };
}

async function refsFor(supabase: McpSupabaseClient, userId: string, rows: QuizRow[]) {
  const [courses, tasks, notes] = await Promise.all([
    lookup(supabase, userId, 'courses', rows.map((r) => r.course_id ?? '')),
    lookup(supabase, userId, 'tasks', rows.map((r) => r.task_id ?? '')),
    lookup(supabase, userId, 'notes', rows.map((r) => r.note_id ?? '')),
  ]);
  return { courses, tasks, notes };
}

/* ── Inputs ─────────────────────────────────────────────────────────── */

export const SendQuizInput = z.object({
  quiz: z.string().trim().min(1).max(QUIZ_TEXT_MAX),
  course_id: idParam().optional(),
  task_id: idParam().optional().describe('The task or reading it tests.'),
  note_id: idParam().optional().describe('The note it tests.'),
  timer_minutes: z.number().int().min(1).max(180).optional(),
});

export const ListQuizzesInput = z.object({
  course_id: idParam().optional(),
  task_id: idParam().optional(),
  limit: z.number().int().min(1).max(50).default(20),
});

export const GetQuizInput = z.object({ quiz_id: idParam() });

// Loose for `attempt_at`, an earlier sitting to mark: no longer offered, and
// still meant by a chat that learnt it before.
export const GradeQuizInput = z.looseObject({
  quiz_id: idParam(),
  grades: z
    .array(z.object({ number: z.number().int().min(1).max(50), score: z.number().min(0).max(20), feedback: z.string().trim().max(FEEDBACK_MAX) }))
    .min(1)
    .max(50),
});

/** The weak point a question tests, when it was sent with one. */
function weakPointOf(question: unknown): string | null {
  const id = (question as { weakPointId?: unknown } | undefined)?.weakPointId;
  return typeof id === 'string' && id ? id : null;
}

/**
 * The weak points a marking settles: every question tied to one was got
 * right, written ones in full, and at least one of them was marked just now.
 * A question the student flagged unclear says nothing either way.
 */
export function settledWeakPoints(questions: QuizQuestion[], attempt: QuizAttempt, justMarked: Set<number>): string[] {
  const settled = new Map<string, { right: boolean; marked: boolean }>();
  questions.forEach((q, i) => {
    const id = weakPointOf(q);
    if (!id || attempt.unclear?.includes(i)) return;
    const mark = attempt.marks?.[String(i)];
    const right = isWritten(q) ? Boolean(mark && mark.score >= mark.outOf) : attempt.picks[i] === q.answer;
    const so = settled.get(id) ?? { right: true, marked: false };
    settled.set(id, { right: so.right && right, marked: so.marked || justMarked.has(i) });
  });
  return [...settled].filter(([, so]) => so.right && so.marked).map(([id]) => id);
}

/* ── Tools ──────────────────────────────────────────────────────────── */

export async function sendQuizTool(
  token: AuthenticatedToken,
  { quiz, course_id, task_id, note_id, timer_minutes }: z.infer<typeof SendQuizInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const parsed = parseQuiz(quiz);
    if (!parsed.ok) {
      return toolError(
        `The quiz did not parse. Fix these and send it again:\n- ${parsed.errors.slice(0, 20).join('\n- ')}\n\nThe format, for reference:\n\n${QUIZ_FORMAT_RULES}`,
      );
    }

    let courseId = course_id ?? null;
    if (task_id) {
      const { data, error } = await supabase.from('tasks').select('id, course_id').eq('id', task_id).eq('user_id', token.userId).maybeSingle();
      if (error) return queryFailed('send_quiz', 'task lookup', error, 'Akada could not look up that task.');
      if (!data) return toolError('That task is not one of the student’s. Find it with get_tasks and use the id it returns.');
      if (courseId && data.course_id && data.course_id !== courseId) return toolError('That task belongs to a different course than course_id. Pass one or the other, or make them agree.');
      courseId = courseId ?? data.course_id ?? null;
    }
    if (note_id) {
      const { data, error } = await supabase.from('notes').select('id, course_id').eq('id', note_id).eq('user_id', token.userId).maybeSingle();
      if (error) return queryFailed('send_quiz', 'note lookup', error, 'Akada could not look up that note.');
      if (!data) return toolError('That note is not on the student’s Study tab. Find it with list_notes and use the id it returns.');
      courseId = courseId ?? data.course_id ?? null;
    }
    if (courseId) {
      const { data, error } = await supabase.from('courses').select('id').eq('id', courseId).eq('user_id', token.userId).maybeSingle();
      if (error) return queryFailed('send_quiz', 'course lookup', error, 'Akada could not look up that course.');
      if (!data) return toolError(COURSE_NOT_THEIRS);
    }

    const tied = [...new Set(parsed.quiz.questions.map(weakPointOf).filter((id): id is string => id !== null))];
    if (tied.length > 0) {
      const read = tied.every((id) => idParam().safeParse(id).success)
        ? await supabase.from('weak_points').select('id').eq('user_id', token.userId).in('id', tied)
        : { data: [], error: null };
      if (read.error) return queryFailed('send_quiz', 'weak points lookup', read.error, 'Akada could not look up those weak points.');
      const theirs = new Set((read.data ?? []).map((row) => String(row.id)));
      const wrong = parsed.quiz.questions.flatMap((q, i) => (weakPointOf(q) && !theirs.has(weakPointOf(q)!) ? [i + 1] : []));
      if (wrong.length > 0) {
        return toolError(`Nothing was sent. The weak point on question ${wrong.join(', ')} is not one of the student’s. Use an id from get_weak_points, or leave the line out.`);
      }
    }

    const { data, error } = await supabase
      .from('quizzes')
      .insert({
        user_id: token.userId,
        course_id: courseId,
        task_id: task_id ?? null,
        note_id: note_id ?? null,
        title: parsed.quiz.title,
        context: parsed.quiz.context || null,
        questions: parsed.quiz.questions,
        timer_minutes: timer_minutes ?? null,
      })
      .select('*')
      .single();
    if (error) return queryFailed('send_quiz', 'quiz insert', error, 'Akada could not save that quiz.');
    const row = data as QuizRow;
    const out = summary(row, await refsFor(supabase, token.userId, [row]));
    return result({
      quiz: out,
      message: `Sent “${out.title}”, ${out.questions} questions, to the student’s Study tab${out.course?.code ? ` under ${out.course.code}` : ''}${out.timer_minutes ? `, timed at ${out.timer_minutes} min` : ''}. They take it in Akada${out.url ? ` at ${out.url}` : ''}; call get_quiz afterwards to see how they did.`,
    });
  } catch (cause) {
    return toolCrashed('send_quiz', cause);
  }
}

export async function listQuizzesTool(
  token: AuthenticatedToken,
  { course_id, task_id, limit }: z.infer<typeof ListQuizzesInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    let request = supabase.from('quizzes').select('*').eq('user_id', token.userId);
    if (course_id) request = request.eq('course_id', course_id);
    if (task_id) request = request.eq('task_id', task_id);
    const { data, error } = await request.order('created_at', { ascending: false }).limit(limit);
    if (error) return queryFailed('list_quizzes', 'quizzes read', error, 'Akada could not read the quizzes.');
    const rows = (data ?? []) as QuizRow[];
    const refs = await refsFor(supabase, token.userId, rows);
    return result({ quizzes: rows.map((r) => summary(r, refs)), count: rows.length });
  } catch (cause) {
    return toolCrashed('list_quizzes', cause);
  }
}

export async function getQuizTool(
  token: AuthenticatedToken,
  { quiz_id }: z.infer<typeof GetQuizInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const { data, error } = await supabase.from('quizzes').select('*').eq('id', quiz_id).eq('user_id', token.userId).maybeSingle();
    if (error) return queryFailed('get_quiz', 'quiz read', error, 'Akada could not read that quiz.');
    if (!data) return toolError('That quiz is not in the student’s Akada. Find it with list_quizzes and use the id it returns.');
    const row = data as QuizRow;
    const questions = cleanQuestions(row.questions);
    const attempts = cleanAttempts(row.attempts);
    const last = attempts[attempts.length - 1];
    return result({
      quiz: {
        ...summary(row, await refsFor(supabase, token.userId, [row])),
        questions: questions.map((q, i) => {
          if (isWritten(q)) {
            const mark = last?.marks?.[String(i)];
            return {
              number: i + 1,
              kind: 'written',
              question: q.prompt,
              ...(weakPointOf(q) ? { weak_point_id: weakPointOf(q) } : {}),
              model_answer: q.modelAnswer ?? '',
              marks: q.marks ?? 1,
              why: q.explain ?? null,
              student_answer: last ? last.written?.[String(i)] ?? '' : null,
              mark: mark ? { score: mark.score, out_of: mark.outOf, feedback: mark.feedback } : null,
            };
          }
          const pick = last?.picks[i];
          return {
            kind: 'multiple_choice',
            number: i + 1,
            question: q.prompt,
            ...(weakPointOf(q) ? { weak_point_id: weakPointOf(q) } : {}),
            options: q.options.map((o, k) => `${LETTERS[k]}) ${o}`),
            answer: LETTERS[q.answer],
            why: q.explain ?? null,
            last_pick: last ? (pick !== undefined && pick >= 0 ? LETTERS[pick] : 'blank') : null,
            last_correct: last ? pick === q.answer : null,
            last_unclear: last ? !!last.unclear?.includes(i) : null,
          };
        }),
        latest_attempt_at: last?.at ?? null,
        history: attempts.map((a) => {
          const t = writtenTally(questions, a);
          return { at: a.at, multiple_choice: a.total ? `${a.score}/${a.total}` : null, unclear: a.unclear?.map((i) => i + 1) ?? [], written: t.count ? { marked: `${t.score}/${t.outOf}`, awaiting_marking: t.pending } : null };
        }),
      },
    });
  } catch (cause) {
    return toolCrashed('get_quiz', cause);
  }
}

export async function gradeQuizTool(
  token: AuthenticatedToken,
  { quiz_id, grades, attempt_at }: z.infer<typeof GradeQuizInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  // The sitting to mark is settled by the first read, so marks written for it
  // never land on one handed in while they were being saved.
  const sitting = { at: typeof attempt_at === 'string' ? attempt_at : undefined };
  return untilWritten(
    () => markSitting(token, quiz_id, sitting, grades, supabase),
    'That quiz kept changing while it was being marked, so nothing was recorded. Send the marks again.',
  );
}

/** One try at grade_quiz: null when the quiz was written to in between. */
async function markSitting(
  token: AuthenticatedToken,
  quiz_id: string,
  sitting: { at?: string },
  grades: z.infer<typeof GradeQuizInput>['grades'],
  supabase: McpSupabaseClient,
) {
  try {
    const { data, error } = await supabase.from('quizzes').select('*').eq('id', quiz_id).eq('user_id', token.userId).maybeSingle();
    if (error) return queryFailed('grade_quiz', 'quiz read', error, 'Akada could not read that quiz.');
    if (!data) return toolError('That quiz is not in the student’s Akada. Find it with list_quizzes and use the id it returns.');
    const row = data as QuizRow;
    const questions = cleanQuestions(row.questions);
    const attempts = cleanAttempts(row.attempts);
    if (!attempts.length) return toolError('The student has not handed this quiz in yet. They take it in Akada first.');
    const at = (sitting.at ??= attempts[attempts.length - 1].at);
    const index = attempts.findIndex((a) => a.at === at);
    if (index < 0) return toolError('The student has no sitting of this quiz at that time. get_quiz lists them.');

    const problems: string[] = [];
    const marks: Record<string, QuizWrittenMark> = { ...(attempts[index].marks ?? {}) };
    for (const g of grades) {
      const q = questions[g.number - 1];
      if (!q) { problems.push(`There is no question ${g.number}.`); continue; }
      if (!isWritten(q)) { problems.push(`Question ${g.number} is multiple choice; Akada marks it itself.`); continue; }
      const outOf = q.marks ?? 1;
      if (g.score > outOf) { problems.push(`Question ${g.number} is out of ${outOf}; ${g.score} is too many.`); continue; }
      marks[String(g.number - 1)] = { score: g.score, outOf, feedback: g.feedback };
    }
    if (problems.length) return toolError(`Nothing was recorded. ${problems.join(' ')}`);

    const next = attempts.map((a, i) => (i === index ? { ...a, marks, markedAt: new Date().toISOString() } : a));
    const { data: written, error: writeError } = await supabase
      .from('quizzes')
      .update({ attempts: next, updated_at: new Date().toISOString() })
      .eq('id', quiz_id)
      .eq('user_id', token.userId)
      // Every write to a quiz moves this on, handing one in from the app too.
      .eq('updated_at', row.updated_at)
      .select('id');
    if (writeError) return queryFailed('grade_quiz', 'marks update', writeError, 'Akada could not record those marks.');
    if (!written?.length) return null;
    const tally = writtenTally(questions, next[index]);
    const a = next[index];
    const settled = settledWeakPoints(questions, a, new Set(grades.map((g) => g.number - 1)));
    let fixed: string[] = [];
    let unfixed = '';
    if (settled.length > 0) {
      // One missed again since this sitting is still open.
      const closed = await supabase
        .from('weak_points')
        .update({ status: 'fixed', fixed_at: new Date().toISOString() })
        .in('id', settled)
        .eq('user_id', token.userId)
        .eq('status', 'open')
        .lte('last_seen_at', at)
        .select('id, summary');
      if (closed.error) {
        console.error('[mcp:grade_quiz] weak points update failed', { code: closed.error.code, message: closed.error.message });
        unfixed = ' The weak points these answers settle could not be marked fixed; resolve_weak_point does it.';
      }
      fixed = ((closed.data ?? []) as { summary: string }[]).map((row) => row.summary);
    }
    return result({
      quiz_id,
      attempt_at: at,
      multiple_choice: a.total ? `${a.score}/${a.total}` : null,
      written: `${tally.score}/${tally.outOf}`,
      awaiting_marking: tally.pending,
      ...(fixed.length > 0 ? { weak_points_fixed: fixed } : {}),
      message: `Marked. Written ${tally.score}/${tally.outOf}${tally.pending ? `, ${tally.pending} still to mark` : ''}${a.total ? `; multiple choice ${a.score}/${a.total}` : ''}. The student sees the marks and your feedback on the quiz in Akada.${fixed.length > 0 ? ` Marked fixed: ${fixed.map((summary) => `“${summary}”`).join(', ')}.` : ''}${unfixed}`,
    });
  } catch (cause) {
    return toolCrashed('grade_quiz', cause);
  }
}

/* ── Registration ───────────────────────────────────────────────────── */

const SEND_QUIZ_DESCRIPTION = `Send a quiz the student takes and has marked in Akada. For a quiz they want to sit in the app; questions asked one by one in chat need no tool. The answers stay hidden until they hand it in. Plain text, 1 to 50 questions, a blank line between them:

# Title
One optional line of context.

1. A question
A) First option
B) Second option
Answer: B
Why: Why B is right and the tempting one is wrong.

2. A written question, with no options
Model answer: What earns full marks.
Marks: 4

Two to six options and one right answer each, no "all of the above", $LaTeX$ is fine. Multiple choice is marked on the spot; written answers are marked later with grade_quiz. If the text does not parse, the reply says what to fix. A question that retests a weak point ends with its own line, "Weak point: " and its id from get_weak_points; got right, that weak point is marked fixed. \`timer_minutes\` is for exam conditions only.`;

const LIST_QUIZZES_DESCRIPTION = 'List the student’s quizzes, newest first, with last and best marks, and `awaiting_marking` on any whose written answers are not marked yet. For "I finished the quiz" and "check my answers".';

const GRADE_QUIZ_DESCRIPTION = 'Mark the written answers on a quiz the student handed in, read with get_quiz. Each gets a `score` out of its marks and `feedback` on what was right and what was missing. Multiple choice is already marked. Full marks on a question with a `weak_point_id` mark that weak point fixed. What they mixed up can be kept with record_weak_points.';

const GET_QUIZ_DESCRIPTION = 'Read one quiz with its answer key and what the student answered last time: which choices were right, what they wrote beside each model answer, and past marks. A question they flagged unclear is left out of the mark.';

export function registerQuizTools(server: McpServer, token: AuthenticatedToken) {
  server.registerTool(
    'send_quiz',
    { title: 'Send a quiz to Akada', description: SEND_QUIZ_DESCRIPTION, inputSchema: SendQuizInput, annotations: { destructiveHint: false, idempotentHint: false } },
    async (input) => sendQuizTool(token, input),
  );
  server.registerTool(
    'list_quizzes',
    { title: 'List Akada quizzes', description: LIST_QUIZZES_DESCRIPTION, inputSchema: ListQuizzesInput, annotations: { readOnlyHint: true } },
    async (input) => listQuizzesTool(token, input),
  );
  server.registerTool(
    'get_quiz',
    { title: 'Read an Akada quiz and its marks', description: GET_QUIZ_DESCRIPTION, inputSchema: GetQuizInput, annotations: { readOnlyHint: true } },
    async (input) => getQuizTool(token, input),
  );
  server.registerTool(
    'grade_quiz',
    { title: 'Mark written answers on an Akada quiz', description: GRADE_QUIZ_DESCRIPTION, inputSchema: GradeQuizInput, annotations: { destructiveHint: false, idempotentHint: true } },
    async (input) => gradeQuizTool(token, input),
  );
}
