'use client';

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import PageShell from '@/components/PageShell';
import HandNote from '@/components/notebook/HandNote';
import Icon from '@/components/notes/Icon';
import QuizText from '@/components/notes/QuizText';
import { useClaudeSheet } from '@/components/claude/ClaudeSheet';
import { useUndo } from '@/components/Undo';
import { missedPrompt } from '@/lib/claude-asks';
import { addQuizAttemptOptimistic, fixWeakPointsFromQuiz, setWeakPointStatusOptimistic, useCourses, useNotes, useQuizzes, useTasks, useWeakPoints } from '@/lib/data-hooks';
import { LETTERS, bestSitting, isWritten, markQuiz, writtenTally } from '@/lib/quiz/format';
import { clearQuizDraft, loadQuizDraft, saveQuizDraft } from '@/lib/quiz/draft';
import { relativeLabel } from '@/lib/notes/store';
import type { Quiz, QuizAttempt, QuizQuestion } from '@/lib/data';

export default function QuizPage() {
  return (
    <Suspense fallback={<PageShell wide>{null}</PageShell>}>
      <QuizScreen />
    </Suspense>
  );
}

function QuizScreen() {
  const id = useSearchParams().get('q') ?? '';
  const { quizzes, loaded, available } = useQuizzes();
  const quiz = quizzes.find((q) => q.id === id);

  return (
    <PageShell wide>
      <div className="notes quiz">
        <Link href="/notes" className="back tap"><Icon name="back" size={14} />Study</Link>
        {!available ? (
          <p className="standfirst">Quizzes are not working right now. Please try again later.</p>
        ) : !loaded ? null : !quiz ? (
          <div className="empty">
            <h1 className="screen-title">Quiz not found</h1>
            <p className="lede">It may have been deleted. Ask Claude to make another.</p>
          </div>
        ) : (
          <Sitting key={quiz.id} quiz={quiz} />
        )}
      </div>
    </PageShell>
  );
}

/**
 * One sitting. Picks are pencilled in with highlighter and written answers
 * go on ruled lines; nothing is marked until the whole paper is handed in.
 * Then the multiple choice is marked on the spot, every question shows what
 * was right and why, and the written answers wait for the assistant, whose
 * marks and notes fill in on the same page when it has read them. A quiz
 * with written questions opens on its last sitting, so coming back after the
 * assistant has marked it shows everything in one place.
 */
function Sitting({ quiz }: { quiz: Quiz }) {
  const { courses } = useCourses();
  const { tasks } = useTasks();
  const { notes } = useNotes();
  const course = quiz.courseId ? courses.find((c) => c.id === quiz.courseId) : undefined;
  const task = quiz.taskId ? tasks.find((t) => t.id === quiz.taskId) : undefined;
  const note = quiz.noteId ? notes.find((n) => n.id === quiz.noteId) : undefined;

  const hasWritten = quiz.questions.some(isWritten);
  const latest = quiz.attempts[quiz.attempts.length - 1];
  // A paper left half done on this device picks up where it was.
  const [draft] = useState(() => loadQuizDraft(quiz.id, quiz.questions.length));
  const [picks, setPicks] = useState<number[]>(() => draft?.picks ?? quiz.questions.map(() => -1));
  const [written, setWritten] = useState<Record<string, string>>(() => draft?.written ?? {});
  // Questions flagged as unclear on this paper; they're marked but don't count.
  const [unclear, setUnclear] = useState<number[]>(() => draft?.unclear ?? []);
  // The sitting on show, by when it was handed in; null is a fresh paper.
  const [viewing, setViewing] = useState<string | null>(() => (!draft && hasWritten && latest ? latest.at : null));
  const [pending, setPending] = useState<QuizAttempt | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  // How many weak points handing this in marked fixed.
  const [fixedCount, setFixedCount] = useState(0);
  const { offer } = useUndo();
  const claude = useClaudeSheet();
  const { weakPoints } = useWeakPoints();

  // The stored copy, so marks the assistant writes show up here when they land.
  const marked = viewing ? quiz.attempts.find((a) => a.at === viewing) ?? (pending?.at === viewing ? pending : null) : null;
  const answered = quiz.questions.filter((q, i) => (isWritten(q) ? !!written[String(i)]?.trim() : picks[i] >= 0 || unclear.includes(i))).length;
  const total = quiz.questions.length;
  const mcqCount = total - quiz.questions.filter(isWritten).length;

  useEffect(() => {
    if (viewing) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [viewing]);

  // Every pick and keystroke is kept as it happens, until the paper is filed.
  useEffect(() => {
    if (!viewing) {
      saveQuizDraft(quiz.id, {
        picks,
        written,
        unclear,
      });
    }
  }, [quiz.id, viewing, picks, written, unclear]);

  const file = async (attempt: QuizAttempt) => {
    setSaving(true);
    setFailed(false);
    try {
      await addQuizAttemptOptimistic(quiz, attempt);
      clearQuizDraft(quiz.id);
      // Only once the answers are saved. If this part fails, "Save it" runs
      // both again: the same attempt is not added twice, and a weak point
      // already fixed is left as it is.
      const fixed = await fixWeakPointsFromQuiz(quiz, attempt);
      setFixedCount((n) => n + fixed.length);
      if (fixed.length > 0) {
        offer({
          label: fixed.length === 1 ? `Fixed: ${fixed[0].summary}` : `${fixed.length} weak points fixed`,
          restore: async () => {
            for (const w of fixed) await setWeakPointStatusOptimistic(w.id, 'open');
            setFixedCount(0);
          },
        });
      }
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const handIn = () => {
    const attempt = markQuiz(quiz.questions, picks, written, unclear);
    setPending(attempt);
    setViewing(attempt.at);
    void file(attempt);
  };

  const again = () => {
    setPicks(quiz.questions.map(() => -1));
    setWritten({});
    setUnclear([]);
    clearQuizDraft(quiz.id);
    setViewing(null);
    setPending(null);
    setFixedCount(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const history = quiz.attempts;
  const best = useMemo(() => bestSitting(marked ? [...history, marked] : history), [history, marked]);
  const tally = marked ? writtenTally(quiz.questions, marked) : null;
  const strokeFor = (attempt: QuizAttempt, q: QuizQuestion, i: number) => {
    if (!isWritten(q)) return attempt.unclear?.includes(i) ? 'unclear' : attempt.picks[i] === q.answer ? 'got' : 'miss';
    const mark = attempt.marks?.[String(i)];
    if (!mark) return 'wait';
    return mark.score >= mark.outOf ? 'got' : mark.score > 0 ? 'part' : 'miss';
  };

  // Marked, with something wrong on it: what to do about that comes next.
  const missed = marked && tally && tally.pending === 0
    ? quiz.questions.some((q, i) => ['miss', 'part'].includes(strokeFor(marked, q, i)))
    : false;
  const openPoints = course ? weakPoints.filter((w) => w.courseId === course.id && w.status === 'open').length : 0;
  const standfirst = [
    course?.code,
    task?.title,
    `${total} ${total === 1 ? 'question' : 'questions'}${hasWritten && mcqCount ? `, ${total - mcqCount} written` : ''}`,
  ].filter(Boolean).join(' · ');

  return (
    <article style={{ ['--c' as string]: course?.color ?? 'var(--line-strong)' }}>
      <header className="page-head">
        <div>
          <p className="standfirst">{standfirst}</p>
          <h1 className="screen-title">{quiz.title}</h1>
          {quiz.context && <p className="quiz-context">{quiz.context}</p>}
          {note && (
            <p className="quiz-context">
              on <Link href={`/notes?n=${encodeURIComponent(note.id)}`} className="hand-underline">{note.title}</Link>
            </p>
          )}
        </div>
      </header>

      {marked && tally ? (
        <section className="quiz-mark" aria-live="polite">
          <div className="quiz-mark-hand">
            {mcqCount > 0 && <HandNote size={34} rotate={-4}>{marked.score} / {marked.total}</HandNote>}
            {tally.count > 0 && (
              <HandNote size={mcqCount ? 21 : 34} rotate={-3}>
                {tally.pending === tally.count ? 'not marked yet' : `${mcqCount ? 'written ' : ''}${tally.score} / ${tally.pending ? tally.outOf : tally.possible}`}
              </HandNote>
            )}
          </div>
          <div>
            <div className="strokes" aria-hidden>
              {quiz.questions.map((q, i) => <span key={i} data-r={strokeFor(marked, q, i)} />)}
            </div>
            <p className="strokes-label">
              {saving ? 'Saving…'
                : failed ? 'Not saved. Try again.'
                  : tally.pending > 0
                    ? <>{tally.pending} written {tally.pending === 1 ? 'answer' : 'answers'} to mark. Tell Claude “grade my quiz”.</>
                    : <>Saved{course ? <> in {course.code}</> : null}{marked.unclear?.length ? <> · {marked.unclear.length} unclear, not counted</> : null}{best && history.length > 1 ? <> · best <b>{best.score}</b>/{best.total}</> : null}</>}
              {!saving && !failed && fixedCount > 0 && <> · {fixedCount} weak {fixedCount === 1 ? 'point' : 'points'} fixed</>}
            </p>
          </div>
        </section>
      ) : history.length > 0 ? (
        <section className="quiz-history" aria-label="Past attempts">
          <span className="eyebrow">Past attempts</span>
          <ul>
            {history.slice(-5).reverse().map((a) => {
              const t = writtenTally(quiz.questions, a);
              return (
                <li key={a.at}>
                  <button type="button" className="quiz-past" onClick={() => setViewing(a.at)} title="See this attempt">
                    <span className="quiz-score">{mcqCount ? `${a.score}/${a.total}` : `${t.score}/${t.pending ? t.outOf : t.possible}`}</span>
                    <span className="strokes" aria-hidden>
                      {quiz.questions.map((q, i) => <span key={i} data-r={strokeFor(a, q, i)} />)}
                    </span>
                    <span className="quiz-when">{relativeLabel(Date.parse(a.at)).toLowerCase()}{t.pending ? ' · to mark' : ''}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <ol className="quiz-list">
        {quiz.questions.map((q, i) => {
          if (isWritten(q)) {
            const text = marked ? marked.written?.[String(i)] ?? '' : written[String(i)] ?? '';
            const mark = marked?.marks?.[String(i)];
            const state = marked ? (mark ? (mark.score >= mark.outOf ? 'got' : mark.score > 0 ? 'part' : 'miss') : 'wait') : undefined;
            return (
              <li key={i} className="quiz-q quiz-written" data-state={state}>
                <p className="quiz-prompt">
                  <span className="quiz-n">{i + 1}</span>
                  <span className="quiz-prompt-text">
                    <QuizText text={q.prompt} />
                    <span className="quiz-marks">{q.marks ?? 1} {(q.marks ?? 1) === 1 ? 'mark' : 'marks'}</span>
                  </span>
                </p>
                {marked ? (
                  <div className="quiz-answer-read">{text || <em>left blank</em>}</div>
                ) : (
                  <AnswerLines
                    label={`Answer to question ${i + 1}`}
                    value={text}
                    onChange={(value) => setWritten((all) => ({ ...all, [String(i)]: value }))}
                  />
                )}
                {marked && (
                  mark ? (
                    <div className="quiz-feedback">
                      <HandNote size={19} rotate={-2}>{mark.score} / {mark.outOf}</HandNote>
                      {mark.feedback && <p>{mark.feedback}</p>}
                      {q.modelAnswer && (
                        <details>
                          <summary>See a full answer</summary>
                          <p><QuizText text={q.modelAnswer} /></p>
                        </details>
                      )}
                    </div>
                  ) : (
                    <p className="quiz-why">Not marked yet</p>
                  )
                )}
              </li>
            );
          }
          const pick = marked ? marked.picks[i] : picks[i];
          const right = marked && pick === q.answer;
          const flagged = marked ? !!marked.unclear?.includes(i) : unclear.includes(i);
          return (
            <li key={i} className="quiz-q" data-state={marked ? (flagged ? 'unclear' : right ? 'got' : 'miss') : undefined} data-unclear={flagged || undefined}>
              <p className="quiz-prompt">
                <span className="quiz-n">{i + 1}</span>
                <span className="quiz-prompt-text"><QuizText text={q.prompt} /></span>
              </p>
              <div className="quiz-options" role="radiogroup" aria-label={`Question ${i + 1}`}>
                {q.options.map((option, k) => {
                  const state = marked
                    ? k === q.answer ? 'right' : k === pick ? 'wrong' : undefined
                    : k === pick ? 'picked' : undefined;
                  return (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={k === pick}
                      disabled={!!marked}
                      className="quiz-option"
                      data-state={state}
                      onClick={() => setPicks((all) => all.map((p, j) => (j === i ? (p === k ? -1 : k) : p)))}
                    >
                      <span className="quiz-letter">{LETTERS[k]}</span>
                      <span className="quiz-option-text"><QuizText text={option} /></span>
                    </button>
                  );
                })}
              </div>
              {!marked && (
                <button
                  type="button"
                  className="quiz-flag"
                  aria-pressed={flagged}
                  title={flagged ? 'Count this question again' : 'If the question is not clear, mark it. It will not count.'}
                  onClick={() => setUnclear((all) => (all.includes(i) ? all.filter((j) => j !== i) : [...all, i]))}
                >
                  {flagged ? 'Unclear, will not count' : 'Unclear?'}
                </button>
              )}
              {marked && (
                <p className="quiz-why">
                  {flagged ? <>Marked unclear, so not counted. The answer is <b>{LETTERS[q.answer]}</b>. </>
                    : right ? null : pick < 0 ? <>Left blank. The answer is <b>{LETTERS[q.answer]}</b>. </> : <>The answer is <b>{LETTERS[q.answer]}</b>. </>}
                  {q.explain ? <QuizText text={q.explain} /> : null}
                </p>
              )}
            </li>
          );
        })}
      </ol>

      <footer className="quiz-foot">
        {marked ? (
          <>
            <button type="button" className="btn btn-primary" onClick={again}><Icon name="read" size={16} />Take it again</button>
            {missed && !failed && (
              <button
                type="button"
                className="btn"
                onClick={() => claude.ask({ does: 'Claude goes over what you got wrong and keeps it as weak points.', prompt: missedPrompt(quiz.title) })}
              >
                Go over what I missed
              </button>
            )}
            {course && openPoints > 0 && (
              <Link href={`/courses/${encodeURIComponent(course.id)}#weak`} className="btn btn-ghost">
                {openPoints} weak {openPoints === 1 ? 'point' : 'points'} in {course.code}
              </Link>
            )}
            {failed && pending && <button type="button" className="btn" onClick={() => void file(pending)}>Save it</button>}
            <Link href="/notes" className="btn btn-ghost">Back to Study</Link>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-primary" onClick={handIn} disabled={!answered}>
              <Icon name="check" size={16} />Finish quiz
            </button>
            <span className="standfirst">{answered === total ? 'All answered' : `${answered} of ${total} answered`}{answered ? ' · saved on this device' : ''}</span>
          </>
        )}
      </footer>
    </article>
  );
}

/**
 * A written answer on ruled lines that grows a line at a time as it fills, so
 * a long answer stays on the page instead of scrolling inside a box.
 */
function AnswerLines({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const grow = () => {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    };
    grow();
    // A narrower page wraps the same words onto more lines.
    const observer = new ResizeObserver(grow);
    observer.observe(el.parentElement ?? el);
    return () => observer.disconnect();
  }, [value]);

  return (
    <textarea
      ref={ref}
      className="quiz-answer"
      aria-label={label}
      placeholder="Write your answer"
      rows={4}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
