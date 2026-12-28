import { completable, type McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import type { readAccessToken } from '@/lib/mcp-auth';
import { mcpSupabase, readStudentSettings } from './_shared';

/**
 * The connector's prompts: the things a student most often starts a chat
 * with Akada to do, offered in Claude's own menu.
 *
 * The app already hands out prompts (lib/claude-asks.ts), which start from
 * one thing on one screen. These start from nothing, in any chat: the course
 * is named by its code and looked up, and the day is the one the app stored.
 * Each spells out the instructions that stop a model guessing.
 */

type AuthenticatedToken = ReturnType<typeof readAccessToken>;

function say(text: string) {
  return { messages: [{ role: 'user' as const, content: { type: 'text' as const, text } }] };
}

/**
 * A course argument that completes from the student's own courses in their
 * active semester, by code or name. Best effort: a failed read offers nothing
 * rather than breaking the menu.
 */
function courseArg(token: AuthenticatedToken, description: string) {
  return completable(z.string().trim().max(120).describe(description), async (value) => {
    try {
      const supabase = mcpSupabase(token.supabaseAccessToken);
      const { semesterId } = await readStudentSettings(token, supabase);
      if (!semesterId) return [];
      const { data } = await supabase
        .from('courses')
        .select('code, name')
        .eq('user_id', token.userId)
        .eq('semester_id', semesterId);
      const needle = String(value ?? '').trim().toLowerCase();
      return ((data ?? []) as { code: string; name: string }[])
        .filter((c) => !needle || `${c.code} ${c.name}`.toLowerCase().includes(needle))
        .map((c) => c.code)
        .slice(0, 20);
    } catch {
      return [];
    }
  });
}

const findCourse = (course: string) =>
  `Find "${course}" with find_course and use the id it returns; if more than one course matches, ask me which I mean.`;

export function planWeekPrompt() {
  return say(`Plan my week in Akada with me.

Start with get_briefing. Then tell me, in a few short lines: what has to happen this week (exams and deadlines first, then anything overdue I still need to do), and which courses are behind their weekly goal.

Before planning anything, ask me which overdue tasks are actually done, and tick those with complete_tasks.

Then give me a plan by day, not by hour. Size it off about_the_student in the briefing (how long my sessions actually run, how many days I usually study, my reading pace), not off an ideal week: a plan I will not follow is worse than a small one I will. Put exam courses first and spread them over several days rather than the night before.

Do not add, re-date or change anything in Akada unless I say yes to it.`);
}

export function studyNowPrompt(minutes?: string) {
  const time = minutes && /^\d{1,3}$/.test(minutes.trim()) ? `${minutes.trim()} minutes` : 'some time';
  return say(`I have ${time} to study right now. What should I do?

Call get_briefing and give me one thing, in a line or two. Take up_next: it already weighs what is due, an exam's run-up and what I was just working on, and up_next.reason says why it is first; say that reason plainly. If up_next is null, no work is due in the next three weeks: take up_next_quiet instead, a session on that course, and say its reason when it has one. session_minutes is sized to how I usually work once there are enough sessions to tell, and is 45 until then; fit it to the time I have. Offer something else instead only if a quiz is waiting to be marked, or up_next will not fit the time I have, in which case take one of up_next.others, and say which. If up_next.why is exam prep, or up_next_quiet has a prepares_for, open with a few questions on my weak points in that course.

If it is a few questions on my weak points or a quiz, offer to start it here. Do not change anything in Akada.`);
}

export function importOutlinePrompt(course: string) {
  return say(`I want to put the ${course} course outline into Akada.

Ask me to attach the outline or syllabus, then stop and wait. Do not call any tool, and do not guess anything from the course code or from what this kind of course usually looks like, until a file is actually attached. If I send a message without one, ask again.

Once it is attached: ${findCourse(course)} If it is not in Akada yet, add it with add_courses, using the code, name and credits the outline gives. Then:

1. set_grading_scheme with every graded component and its weight as a percentage of the course, whether it is graded absolutely or relatively (say if you had to assume), and any rule where not every item counts, such as best 6 of 7 quizzes, with each item in that group carrying what one counted item is worth. This lands as a proposal; tell me to accept it on the course page.
2. Read my tasks for the course with get_tasks, then create_tasks for every deadline the outline actually dates and I do not already have: each midterm, final, quiz or test as kind exam with its weight; each reading as kind reading with pages when the outline gives them; everything else as kind task. No date the outline does not state.

Then tell me in a few lines what went in, and anything the outline was vague or silent about.`);
}

/**
 * How a question asked in a chat is run and judged. Nothing is shown before
 * the attempt, since an answer in view turns remembering into reading; everything
 * is shown after it, since a student marking themselves against nothing calls
 * half right answers right.
 */
const ASKING = `Wait for my answer before you say anything about whether it is right. Do not show me the answer, a solution, a worked example or a hint first; if I ask for a hint, give the smallest one that gets me moving.

Once I have answered, show me the correct answer or the key points I should have hit, so I can compare mine against it. Then tell me plainly how it went: right if I got it without help, partly if I only got some of it or needed a hint, wrong if I could not. Do not round up.`;

export function testMePrompt(course?: string) {
  return say(`Quiz me on what I keep getting wrong${course ? ` in ${course}` : ''}.

${course ? `${findCourse(course)} ` : ''}Read get_weak_points${course ? ' for it' : ''}, and my notes with list_notes and get_note if there are too few. One question at a time, a fresh one each time, mixed rather than in order.

${ASKING}

When I get one right, resolve_weak_point. When I miss, record_weak_points. At the end tell me what to go back over.`);
}

export function examPrepPrompt(course: string) {
  return say(`Help me get ready for my next exam in ${course}.

${findCourse(course)} Then read get_briefing, and get_weak_points and get_grades for that course.

Tell me in a few lines: when the exam is and what it is worth, what is still shaky (my open weak points, most missed first), and how many days I have. If the exam is not in Akada as kind exam, say so and offer to fix it with update_tasks or create_tasks.

Then propose study sessions between now and the exam, spread out rather than crammed into the last night, each opening with a few questions from memory. Do not add them to Akada unless I ask.

Then start: retest my weakest point first, one question at a time, nothing shown before I answer, the right answer after. Only call resolve_weak_point when I get one right on a retest. Record any new confusion with record_weak_points.`);
}

export function logSittingPrompt() {
  return say(`I just finished studying and want it in Akada.

Ask me in one message: which course, what I worked on (and which task, if it was one), how many minutes I actually focused, any break, and whether it was a practice paper I marked and what it scored.

Then log it with log_study_session using only what I told you: never estimate minutes or a score, and keep breaks out of the focus time. Leave the date out unless I say it was another day. If I finished a task, find it with get_tasks and tick it with complete_tasks rather than adding a new one.

Last, ask if anything in the session kept going wrong, and record it with record_weak_points if I name something.`);
}

/**
 * Registered after the tools. Every prompt that asks the model to write is
 * left out of a read-only connection, where the tools it names are switched
 * off and it could only fail halfway through.
 */
export function registerPrompts(server: McpServer, token: AuthenticatedToken, canWrite: boolean) {
  server.registerPrompt(
    'plan_week',
    { title: 'Plan my week', description: 'Where you stand this week in Akada, and a plan sized to how you actually study.' },
    () => planWeekPrompt(),
  );
  server.registerPrompt(
    'study_now',
    {
      title: 'What should I study now?',
      description: 'One thing to do with the time you have, and why it beats the rest.',
      argsSchema: z.object({ minutes: z.string().trim().max(20).optional().describe('How many minutes you have, if you know.') }),
    },
    ({ minutes }) => studyNowPrompt(minutes),
  );
  if (!canWrite) return;
  server.registerPrompt(
    'import_outline',
    {
      title: 'Put a course outline into Akada',
      description: 'Attach an outline: the grading scheme goes in as a proposal, and every dated exam, reading and deadline goes on the list.',
      argsSchema: z.object({ course: courseArg(token, 'The course, by its code.') }),
    },
    ({ course }) => importOutlinePrompt(course),
  );
  server.registerPrompt(
    'test_me',
    {
      title: 'Test me on what I get wrong',
      description: 'Questions on your weak points, one at a time. What you get right comes off the list.',
      argsSchema: z.object({ course: courseArg(token, 'One course, or leave it out for all of them.').optional() }),
    },
    ({ course }) => testMePrompt(course || undefined),
  );
  server.registerPrompt(
    'exam_prep',
    {
      title: 'Get ready for an exam',
      description: 'What is still shaky before your next exam in a course, a spaced plan to it, and a retest of the weakest point first.',
      argsSchema: z.object({ course: courseArg(token, 'The course the exam is in.') }),
    },
    ({ course }) => examPrepPrompt(course),
  );
  server.registerPrompt(
    'log_sitting',
    { title: 'Log a study session', description: 'Tell Claude what you just did; it goes into Akada as you said it.' },
    () => logSittingPrompt(),
  );
}
