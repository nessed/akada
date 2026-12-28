import type { QuizAttempt, QuizQuestion, QuizWrittenMark } from '@/lib/data/types';

/**
 * The quiz format, written once. The connector hands it to an assistant so a
 * quiz sent from a chat parses the same way every time, and the parser below
 * is what holds it to it. Plain text rather than JSON on purpose: a model
 * writes this shape without slipping, and a person can read it back.
 */
export const QUIZ_FORMAT_RULES = `QUIZ FORMAT

Plain text, one quiz per call. Nothing else in the text: no preamble, no code fences, no HTML.

# Quiz title
Optional one line of context (course, chapter, pages).

1. The question, on one or more lines.
A) First option
B) Second option
C) Third option
D) Fourth option
Answer: B
Why: One or two sentences on why B is right, and why the tempting wrong one is wrong.

2. The next question.
A) ...
B) ...
Answer: A
Why: ...

3. A written question: no options, the student types an answer.
Model answer: What a full-marks answer says. Hidden until it is marked; you mark against it.
Marks: 4

4. A question that tests a weak point already in Akada.
A) ...
B) ...
Answer: B
Why: ...
Weak point: the id of that weak point, from get_weak_points

RULES
1. The first line is "# " and the title. The line after it, if it is not a question, is kept as the context line.
2. Number questions "1.", "2.", ... at the start of the line. A question can run over several lines until its first option.
3. Options are a capital letter and ")" at the start of the line: "A) ", "B) ", up to "F) ". Between 2 and 6 options, in order, no gaps.
4. Exactly one right answer per question, given as "Answer: " and its letter.
5. "Why: " is optional but wanted. It is shown after the student answers, so explain the idea, not just the letter.
6. A written question has no options. Instead it has "Model answer: " (required) and optionally "Marks: " with a whole number from 1 to 20 (default 1). Use them for explain, compare, derive or apply questions. Multiple-choice questions are marked in Akada the moment the student hands in; written ones wait for you: when the student comes back, call get_quiz to read what they wrote and grade_quiz to mark it.
7. Plain words. $inline LaTeX$ is fine. No "All of the above" or "None of the above".
8. Between 1 and 50 questions, in any mix. Leave a blank line between questions.
9. "Weak point: " is optional: the id of the weak point a question tests, exactly as get_weak_points gave it, on its own line at the end of the question. When the student gets a multiple-choice question with one right, Akada marks that weak point fixed by itself. Never make an id up; a question that tests no known weak point has no such line.`;

export const QUIZ_TITLE_MAX = 300;
export const QUIZ_TEXT_MAX = 100_000;
export const QUIZ_QUESTIONS_MAX = 50;
/** Attempts kept per quiz, oldest dropped first. */
export const QUIZ_ATTEMPTS_MAX = 30;

export interface ParsedQuiz {
  title: string;
  context: string;
  questions: QuizQuestion[];
}

export type ParseResult = { ok: true; quiz: ParsedQuiz } | { ok: false; errors: string[] };

const QUESTION = /^\s*(\d{1,3})[.)]\s+(.*)$/;
const OPTION = /^\s*\(?([A-Fa-f])[.)]\s+(.*)$/;
const ANSWER = /^\s*\**answer\**\s*[:：]\**\s*\(?([A-Fa-f])\)?\b/i;
const WHY = /^\s*\**(why|explanation|because)\**\s*[:：]\**\s*(.*)$/i;
const MODEL = /^\s*\**(model answer|mark scheme|rubric)\**\s*[:：]\**\s*(.*)$/i;
const MARKS = /^\s*\**marks?\**\s*[:：]\**\s*(\d{1,3})\s*$/i;
// Any text after the colon is taken off the question; only an id is kept.
const WEAK = /^\s*\**weak[\s_-]*points?(?:[\s_-]*id)?\**\s*[:：]\**\s*(.*)$/i;
export const WRITTEN_MARKS_MAX = 20;
const TITLE = /^\s*#\s+(.+)$/;

/**
 * A weak point's id as a question carries it, or undefined. Only its shape is
 * checked here: whether it is one of the student's is settled when the quiz
 * is handed in, and one that is not is ignored.
 */
function cleanWeakPointId(value: unknown): string | undefined {
  const id = typeof value === 'string' ? value.trim() : '';
  return /^[\w-]{1,64}$/.test(id) ? id : undefined;
}

/** `weakPointId` when there is one, for spreading into a question. */
const tied = (value: unknown): Pick<QuizQuestion, 'weakPointId'> => {
  const weakPointId = cleanWeakPointId(value);
  return weakPointId ? { weakPointId } : {};
};

/**
 * Reads a quiz written in QUIZ_FORMAT_RULES. Every problem is reported with
 * its question number, so an assistant can fix the text and send it again.
 */
export function parseQuiz(text: string): ParseResult {
  const lines = text.replace(/\r\n?/g, '\n').replace(/^\s*```[\w-]*\s*\n|\n\s*```\s*$/g, '').split('\n');
  const errors: string[] = [];
  let title = '';
  let context = '';
  const questions: QuizQuestion[] = [];
  type Draft = { n: number; prompt: string[]; options: string[]; letters: string[]; answer: string | null; why: string[]; model: string[]; marks: number | null; weak: string; mode: 'prompt' | 'options' | 'why' | 'model' };
  let draft: Draft | null = null;

  const close = () => {
    if (!draft) return;
    const d = draft;
    draft = null;
    const label = `Question ${d.n}`;
    const prompt = d.prompt.join(' ').replace(/\s+/g, ' ').trim();
    if (!prompt) errors.push(`${label}: the question text is empty.`);
    const modelAnswer = d.model.join('\n').trim();
    if (!d.options.length) {
      // No options: a written question, marked later against its model answer.
      if (!modelAnswer) errors.push(`${label}: has no options, so it is a written question, and needs a "Model answer: " line. For multiple choice, give options "A) ...", "B) ...".`);
      if (d.answer) errors.push(`${label}: has an "Answer: " letter but no options.`);
      const marks = d.marks ?? 1;
      if (marks < 1 || marks > WRITTEN_MARKS_MAX) errors.push(`${label}: marks must be between 1 and ${WRITTEN_MARKS_MAX}.`);
      const explain = d.why.join(' ').replace(/\s+/g, ' ').trim();
      questions.push({ kind: 'open', prompt, options: [], answer: -1, modelAnswer, marks, ...(explain ? { explain } : {}), ...tied(d.weak) });
      return;
    }
    if (modelAnswer || d.marks !== null) errors.push(`${label}: "Model answer" and "Marks" are for written questions, which have no options.`);
    if (d.options.length < 2) errors.push(`${label}: needs at least 2 options written "A) ...", "B) ...".`);
    if (d.options.length > 6) errors.push(`${label}: has ${d.options.length} options; 6 at most.`);
    const expected = 'ABCDEF'.slice(0, d.letters.length);
    if (d.letters.join('') !== expected) errors.push(`${label}: options must run A, B, C… in order with no gaps (got ${d.letters.join(', ')}).`);
    if (!d.answer) errors.push(`${label}: missing an "Answer: " line with the right letter.`);
    const answer = d.answer ? d.letters.indexOf(d.answer) : -1;
    if (d.answer && answer < 0) errors.push(`${label}: the answer ${d.answer} is not one of its options.`);
    if (d.options.some((o) => !o.trim())) errors.push(`${label}: an option is empty.`);
    const explain = d.why.join(' ').replace(/\s+/g, ' ').trim();
    questions.push({ prompt, options: d.options.map((o) => o.trim()), answer: Math.max(0, answer), ...(explain ? { explain } : {}), ...tied(d.weak) });
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      if (draft && ((draft as Draft).mode === 'why' || (draft as Draft).mode === 'model')) (draft as Draft).mode = 'options';
      continue;
    }
    const t = TITLE.exec(line);
    if (t && !draft && !questions.length && !title) {
      title = t[1].replace(/[*_`~]/g, '').trim();
      continue;
    }
    const q = QUESTION.exec(line);
    if (q) {
      close();
      draft = { n: Number(q[1]), prompt: [q[2]], options: [], letters: [], answer: null, why: [], model: [], marks: null, weak: '', mode: 'prompt' };
      continue;
    }
    if (!draft) {
      if (title && !context && !questions.length) context = line.trim();
      else errors.push(`Line "${line.trim().slice(0, 60)}" is outside any question. Start each question with its number, like "1. ".`);
      continue;
    }
    const d: Draft = draft;
    const a = ANSWER.exec(line);
    if (a) {
      d.answer = a[1].toUpperCase();
      d.mode = 'options';
      continue;
    }
    const mm = MODEL.exec(line);
    if (mm) {
      d.model.push(mm[2]);
      d.mode = 'model';
      continue;
    }
    const mk = MARKS.exec(line);
    if (mk) {
      d.marks = Number(mk[1]);
      d.mode = 'options';
      continue;
    }
    const wp = WEAK.exec(line);
    if (wp && (d.mode !== 'prompt' || /^[0-9a-f-]{36}$/i.test(wp[1].trim()))) {
      d.weak = wp[1].replace(/[`*]/g, '');
      d.mode = 'options';
      continue;
    }
    const w = WHY.exec(line);
    if (w) {
      d.why.push(w[2]);
      d.mode = 'why';
      continue;
    }
    const o = OPTION.exec(line);
    if (o && d.mode !== 'why' && d.mode !== 'model') {
      d.letters.push(o[1].toUpperCase());
      d.options.push(o[2]);
      d.mode = 'options';
      continue;
    }
    if (d.mode === 'prompt') d.prompt.push(line.trim());
    else if (d.mode === 'why') d.why.push(line.trim());
    else if (d.mode === 'model') d.model.push(line.trim());
    else if (d.options.length && !d.answer) d.options[d.options.length - 1] += ` ${line.trim()}`;
    else errors.push(`Question ${d.n}: could not place the line "${line.trim().slice(0, 60)}".`);
  }
  close();

  if (!questions.length && !errors.length) errors.push('No questions found. Number each one "1. ", "2. " at the start of its line.');
  if (questions.length > QUIZ_QUESTIONS_MAX) errors.push(`${questions.length} questions; ${QUIZ_QUESTIONS_MAX} at most in one quiz.`);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    quiz: {
      title: (title || 'Quiz').slice(0, QUIZ_TITLE_MAX),
      context: context.slice(0, 300),
      questions,
    },
  };
}

/** Questions from storage, with anything malformed dropped rather than trusted. */
export function cleanQuestions(value: unknown): QuizQuestion[] {
  if (!Array.isArray(value)) return [];
  const out: QuizQuestion[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const q = item as Record<string, unknown>;
    if (q.kind === 'open') {
      if (typeof q.prompt !== 'string') continue;
      const marks = Math.min(WRITTEN_MARKS_MAX, Math.max(1, Math.round(Number(q.marks) || 1)));
      out.push({
        kind: 'open',
        prompt: q.prompt,
        options: [],
        answer: -1,
        modelAnswer: typeof q.modelAnswer === 'string' ? q.modelAnswer : '',
        marks,
        ...(typeof q.explain === 'string' && q.explain ? { explain: q.explain } : {}),
        ...tied(q.weakPointId ?? q.weak_point_id),
      });
      continue;
    }
    const options = Array.isArray(q.options) ? q.options.filter((o): o is string => typeof o === 'string') : [];
    const answer = Number(q.answer);
    if (typeof q.prompt !== 'string' || options.length < 2 || !Number.isInteger(answer) || answer < 0 || answer >= options.length) continue;
    out.push({ prompt: q.prompt, options, answer, ...(typeof q.explain === 'string' && q.explain ? { explain: q.explain } : {}), ...tied(q.weakPointId ?? q.weak_point_id) });
  }
  return out;
}

export function cleanAttempts(value: unknown): QuizAttempt[] {
  if (!Array.isArray(value)) return [];
  const out: QuizAttempt[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const a = item as Record<string, unknown>;
    const picks = Array.isArray(a.picks) ? a.picks.map((p) => (Number.isInteger(p) ? (p as number) : -1)) : [];
    const score = Number(a.score);
    const total = Number(a.total);
    if (typeof a.at !== 'string' || !Number.isFinite(score) || !Number.isFinite(total) || total < 0) continue;
    const attempt: QuizAttempt = { at: a.at, picks, score, total };
    const written = cleanWritten(a.written);
    if (Object.keys(written).length) attempt.written = written;
    const marks = cleanMarks(a.marks);
    if (Object.keys(marks).length) attempt.marks = marks;
    if (typeof a.markedAt === 'string') attempt.markedAt = a.markedAt;
    const unclear = Array.isArray(a.unclear) ? [...new Set(a.unclear.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < 100))].sort((x, y) => x - y) : [];
    if (unclear.length) attempt.unclear = unclear;
    out.push(attempt);
  }
  return out.slice(-QUIZ_ATTEMPTS_MAX);
}

/**
 * A quiz's attempts with one more. An attempt is known by when it was handed
 * in, so filing the same one again, after a save whose answer never came
 * back, replaces it instead of adding a second.
 */
export function withAttempt(attempts: unknown, attempt: QuizAttempt): QuizAttempt[] {
  return cleanAttempts([...cleanAttempts(attempts).filter((a) => a.at !== attempt.at), attempt]);
}

export const WRITTEN_MAX = 5000;
export const FEEDBACK_MAX = 2000;

function cleanWritten(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [key, text] of Object.entries(value as Record<string, unknown>)) {
    if (/^\d{1,2}$/.test(key) && typeof text === 'string' && text.trim()) out[key] = text.slice(0, WRITTEN_MAX);
  }
  return out;
}

function cleanMarks(value: unknown): Record<string, QuizWrittenMark> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, QuizWrittenMark> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!/^\d{1,2}$/.test(key) || !raw || typeof raw !== 'object') continue;
    const m = raw as Record<string, unknown>;
    const outOf = Number(m.outOf);
    const score = Number(m.score);
    if (!Number.isFinite(outOf) || outOf < 1 || !Number.isFinite(score) || score < 0 || score > outOf) continue;
    out[key] = { score, outOf, feedback: typeof m.feedback === 'string' ? m.feedback.slice(0, FEEDBACK_MAX) : '' };
  }
  return out;
}

export const isWritten = (q: QuizQuestion) => q.kind === 'open';

/**
 * Marks a sitting. Multiple-choice questions are marked against the key on
 * the spot, a blank (-1) counting wrong; `score` and `total` are that part
 * alone. A question flagged unclear is taken out of both, right or wrong, so
 * a badly worded question can't cost or earn a mark. Written answers are
 * kept, unmarked, for the assistant.
 */
export function markQuiz(questions: QuizQuestion[], picks: number[], written: Record<string, string> = {}, unclear: number[] = []): QuizAttempt {
  const clean = questions.map((q, i) => (!isWritten(q) && Number.isInteger(picks[i]) ? picks[i] : -1));
  const flagged = [...new Set(unclear)].filter((i) => questions[i] && !isWritten(questions[i])).sort((a, b) => a - b);
  const counts = (q: QuizQuestion, i: number) => !isWritten(q) && !flagged.includes(i);
  const total = questions.filter(counts).length;
  const score = questions.reduce((n, q, i) => n + (counts(q, i) && clean[i] === q.answer ? 1 : 0), 0);
  const attempt: QuizAttempt = { at: new Date().toISOString(), picks: clean, score, total };
  if (flagged.length) attempt.unclear = flagged;
  const kept = cleanWritten(Object.fromEntries(Object.entries(written).filter(([k]) => questions[Number(k)] && isWritten(questions[Number(k)]))));
  if (Object.keys(kept).length) attempt.written = kept;
  return attempt;
}

/**
 * The weak points an attempt has shown to be fixed: every multiple-choice
 * question tied to one was answered right. One wrong or blank answer leaves
 * it open, and a question flagged unclear says nothing either way. Written
 * answers are Claude's to judge.
 */
export function clearedWeakPoints(questions: QuizQuestion[], attempt: Pick<QuizAttempt, 'picks' | 'unclear'>): string[] {
  const right = new Map<string, boolean>();
  questions.forEach((q, i) => {
    if (!q.weakPointId || isWritten(q) || attempt.unclear?.includes(i)) return;
    right.set(q.weakPointId, (right.get(q.weakPointId) ?? true) && attempt.picks[i] === q.answer);
  });
  return [...right].filter(([, ok]) => ok).map(([id]) => id);
}

/**
 * Where a sitting's written part stands. `pending` is written questions not
 * yet marked (a blank one is marked 0 by the assistant like any other, so it
 * still waits), `score` and `outOf` what has been marked so far.
 */
export function writtenTally(questions: QuizQuestion[], attempt: QuizAttempt) {
  let count = 0;
  let pending = 0;
  let score = 0;
  let outOf = 0;
  questions.forEach((q, i) => {
    if (!isWritten(q)) return;
    count++;
    const mark = attempt.marks?.[String(i)];
    if (mark) {
      score += mark.score;
      outOf += mark.outOf;
    } else pending++;
  });
  return { count, pending, score, outOf, possible: questions.reduce((n, q) => n + (isWritten(q) ? q.marks ?? 1 : 0), 0) };
}

/** The best multiple-choice sitting by share right, so sittings with different questions set aside compare fairly. */
export function bestSitting(attempts: QuizAttempt[]): QuizAttempt | undefined {
  return attempts.reduce<QuizAttempt | undefined>((b, a) => {
    if (!a.total) return b;
    if (!b || a.score / a.total > b.score / b.total) return a;
    return b;
  }, undefined);
}

export const LETTERS = 'ABCDEF';
