import type { WeakPoint } from '@/lib/data/types';

/**
 * The prompts behind the Claude buttons that did not have one of their own.
 *
 * "Get them in with Claude" on Today, "have Claude write one" on the Study
 * shelf and "quiz me" on the quiz shelf used to send the reader to a docs
 * page and leave the asking to them. Each is now the exact words the shared
 * Claude sheet copies (components/claude/ClaudeSheet.tsx). The note-format
 * prompt lives in lib/notes/prompt.ts.
 */

const OUTLINE_LEAD = 'Put everything from';
const QUIZ_LEAD = 'Quiz me';

/**
 * One course outline, into Akada: the deadlines and the grading together.
 *
 * The one outline message in the app. The course page used to copy another,
 * which asked only for the grading, so a student could accept five weights
 * and have no deadlines. That one also carried the course's raw id and a
 * tool's name. A student reads this before sending it, so it has neither:
 * Claude finds the course by its code, and the connector tells it how.
 *
 * The last line is load-bearing. A model that starts from a course code
 * with no file attached makes up a scheme that looks right.
 */
export function outlinePrompt(courseCodes: string[]): string {
  const which = courseCodes.length === 1 ? `this ${courseCodes[0]} outline` : 'this course outline';
  return `${OUTLINE_LEAD} ${which} into Akada: every quiz, assignment, reading and exam, with its date and what it is worth, and how the course is graded.

If a date or a weight is not in the outline, tell me. Don't guess. If you can't see an outline, ask me for it first.`;
}

/** Whether a message is the outline one, which the Claude sheet explains further. */
export function isOutlinePrompt(prompt: string): boolean {
  return prompt.startsWith(OUTLINE_LEAD);
}

/** Whether a message asks for a quiz, so the sheet can watch for it to land. */
export function isQuizPrompt(prompt: string): boolean {
  return prompt.startsWith(QUIZ_LEAD);
}

/** After a quiz with wrong answers: go over them, and keep them as weak points. */
export function missedPrompt(quizTitle: string): string {
  return `Look at my last try at the quiz "${quizTitle}" in Akada. Go over the ones I got wrong with me, one at a time, and save what I mixed up as weak points in Akada.`;
}

/** A study note on something, written onto the Study shelf. */
export function notePrompt(courseCode: string | null): string {
  const where = courseCode ? ` under ${courseCode}` : '';
  return `Write me a study note and save it to Akada${where}.

I'll tell you the topic and attach or paste what it should come from: lecture slides, a chapter, my own rough notes. Wait for that before you write anything, and don't add facts that aren't in what I give you.

Keep every number, name and page reference. Put a few "check yourself" questions at the end.`;
}

/** A quiz on something, sent to the quiz shelf. */
export function quizPrompt(courseCode: string | null): string {
  const where = courseCode ? ` for ${courseCode}` : '';
  return `${QUIZ_LEAD}${where} in Akada.

Ask me what it should cover first, or use my weak points and notes in Akada if I say so. Then make ten questions and send them to Akada as a quiz, so I can take it there. Don't show me the answers here.`;
}

/**
 * A quiz on the weak points shown, from "Quiz me on these". It names them the
 * way the list does, so the student can read what they are sending; Claude
 * finds each one's id itself. Tying every question to its point is what lets
 * a right answer mark it fixed (lib/quiz/format.ts, `clearedWeakPoints`).
 */
export function weakPointsPrompt(
  courseCode: string,
  points: Pick<WeakPoint, 'summary' | 'section' | 'pageRef'>[],
): string {
  const lines = points.map((p, i) => {
    const where = [p.section && `section ${p.section}`, p.pageRef].filter(Boolean).join(', ');
    return `${i + 1}. ${p.summary}${where ? ` (${where})` : ''}`;
  });
  return `${QUIZ_LEAD} on my weak points in ${courseCode}, from Akada:

${lines.join('\n')}

Make one or two new multiple-choice questions on each and send them to Akada as a quiz, so I can take it there. Tie every question to the weak point it tests, so the ones I get right are marked fixed. Don't show me the answers here.`;
}
