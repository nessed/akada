'use client';

import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ConnectBrief, ConnectHelp, OpenClaudeLink } from '@/components/claude/ConnectSteps';
import { useLeaving } from '@/components/Leaving';
import LoadingIndicator from '@/components/LoadingIndicator';
import { isOutlinePrompt, isQuizPrompt } from '@/lib/claude-asks';
import { ADD_TO_CLAUDE_URL, CLAUDE_NEW_CHAT } from '@/lib/claude-page';
import { useCourses, useQuizzes, useTasks } from '@/lib/data-hooks';
import { useClaudeConnected } from '@/lib/use-claude-connected';

/**
 * What a Claude button hands over: one line on what Claude will do with it,
 * and the exact words it will be given.
 */
export interface ClaudeAsk {
  /** "Claude writes a study note from what you give it." */
  does: string;
  /** The prompt, exactly as it will be copied. */
  prompt: string;
  /** For an outline: the course to name when saying what to attach. */
  course?: string;
  /** Kept for callers that say so; an outline message is recognised without it. */
  reviewOutline?: boolean;
}

interface ClaudeSheetApi {
  ask: (request: ClaudeAsk) => void;
}

const ClaudeSheetContext = createContext<ClaudeSheetApi | null>(null);

/**
 * Every "ask Claude" in the app, as one sheet with two faces.
 *
 * An account that has never let Claude in gets step 1, letting it in, with
 * everything Claude is about to show said before the button that opens it.
 * The message is not on that face: both used to be, with two bright buttons,
 * and a message pasted into a Claude that has no Akada does nothing. Once
 * Claude is in, the same sheet turns to step 2, the message and where to
 * send it. An account that has connected before starts there.
 */
export default function ClaudeSheetProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<ClaudeAsk | null>(null);
  const ask = useCallback((request: ClaudeAsk) => setCurrent(request), []);
  const close = useCallback(() => setCurrent(null), []);
  return (
    <ClaudeSheetContext.Provider value={{ ask }}>
      {children}
      <ClaudeSheet request={current} onClose={close} />
    </ClaudeSheetContext.Provider>
  );
}

export function useClaudeSheet(): ClaudeSheetApi {
  const api = useContext(ClaudeSheetContext);
  if (!api) throw new Error('useClaudeSheet must be used inside ClaudeSheetProvider');
  return api;
}

const QUIET_LINK = 'inline-flex min-h-[44px] items-center bg-transparent text-left font-serif text-[14px] text-ink-soft';

function ClaudeSheet({ request, onClose }: { request: ClaudeAsk | null; onClose: () => void }) {
  const [shown, leaving] = useLeaving(request);
  const view = request ?? shown;
  /* Which face, once the reader or the account has settled it. Held here so a
     lost network on the way back from Claude cannot turn step 2 into step 1. */
  const [face, setFace] = useState<'connect' | 'send' | null>(null);
  /** Step 1 was on screen, so step 2 is said to be step 2. */
  const [came, setCame] = useState(false);
  const [opened, setOpened] = useState(false);
  const connected = useClaudeConnected(Boolean(view), opened);
  /** What Claude has put in since the message was copied. */
  const [arrived, setArrived] = useState<Arrival | null>(null);
  const [help, setHelp] = useState(false);
  const [copied, setCopied] = useState<'yes' | 'blocked' | 'failed' | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const helpRef = useRef<HTMLDivElement | null>(null);
  const promptRef = useRef<HTMLPreElement | null>(null);

  const open = Boolean(request);
  const step = face ?? (connected === undefined ? 'asking' : connected ? 'send' : 'connect');

  useEffect(() => {
    if (!request) return;
    setCopied(null);
    setArrived(null);
    setHelp(false);
    setOpened(false);
    setCame(false);
    // Asking to let Claude in again lasts as long as the sheet it was asked on.
    setFace((was) => (was === 'connect' ? null : was));
  }, [request]);

  // Back from Claude with the key handed over: move on without being asked.
  // It is the moment it was handed over, so doing it a second time counts too.
  useEffect(() => {
    if (connected) setFace('send');
  }, [connected]);

  useEffect(() => {
    if (open && step === 'connect') setCame(true);
  }, [open, step]);

  /* The keyboard and a screen reader come into the sheet with it, start each
     face at its heading, stay inside while it is up, and go back after. */
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    return () => {
      if (before?.isConnected) before.focus();
    };
  }, [open]);

  const done = arrived !== null;
  useEffect(() => {
    if (open) headingRef.current?.focus({ preventScroll: true });
  }, [open, step, done]);

  useEffect(() => {
    if (help) helpRef.current?.focus();
  }, [help]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const stops = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>('a[href], button, summary, [tabindex="0"]'),
      ).filter((el) => el.offsetParent !== null);
      const at = document.activeElement;
      const outside = !panelRef.current.contains(at);
      if (event.shiftKey && (outside || at === stops[0] || at === headingRef.current)) {
        event.preventDefault();
        stops[stops.length - 1]?.focus();
      } else if (!event.shiftKey && (outside || at === stops[stops.length - 1])) {
        event.preventDefault();
        stops[0]?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!view) return null;

  const outline = isOutlinePrompt(view.prompt);
  const quiz = isQuizPrompt(view.prompt);

  /* The clipboard write has to start in the click's own task or Safari treats
     it as untrusted, so nothing is awaited before it. Claude is opened after
     it lands, since a tab that has lost the screen may not write. */
  async function copyAndOpen() {
    if (!view) return;
    try {
      await navigator.clipboard.writeText(view.prompt);
    } catch {
      // The words are on the sheet; select them to be copied by hand.
      setCopied('failed');
      const node = promptRef.current;
      if (node) {
        const range = document.createRange();
        range.selectNodeContents(node);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      return;
    }
    const tab = window.open(CLAUDE_NEW_CHAT, '_blank');
    if (tab) tab.opener = null;
    setCopied(tab ? 'yes' : 'blocked');
  }

  const landed = step === 'send' ? arrived : null;
  const title =
    step !== 'send'
      ? 'Let Claude into your Akada'
      : landed && 'quizId' in landed
        ? 'Your quiz is here'
        : landed
        ? `${landed.count} ${landed.count === 1 ? 'thing' : 'things'} added${landed.code ? ` to ${landed.code}` : ''}`
        : !outline
          ? view.does
          : connected && came
            ? 'Claude is in. Now give it an outline.'
            : `Give Claude ${view.course ? `your ${view.course}` : 'a course'} outline`;

  return (
    <div className={`sheet-lift fixed inset-0 z-[90] flex items-end ${leaving ? 'sheet-leaving' : 'animate-fade-in'}`}>
      {/* A second Close for the pointer only; the named one is in the sheet. */}
      <button type="button" aria-hidden tabIndex={-1} onClick={onClose} className="absolute inset-0 scrim backdrop-blur-sm" />
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="claude-sheet-title"
        className="relative flex max-h-[94vh] w-full flex-col rounded-t-3xl bg-bg px-6 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] animate-slide-up md:mx-auto md:max-w-xl"
      >
        <div className="mx-auto mb-3 h-1 w-9 shrink-0 rounded-full bg-line-strong" />
        <p className="eyebrow m-0 pr-12">
          {step === 'connect' ? 'Step 1 of 2, only once' : step === 'send' && came ? 'Step 2 of 2' : 'Ask Claude'}
        </p>
        <h3
          ref={headingRef}
          id="claude-sheet-title"
          tabIndex={-1}
          className="m-0 mb-2.5 mt-1.5 pr-8 font-serif text-[23px] font-medium leading-[1.2] tracking-[-0.015em] text-ink outline-none"
        >
          {title}
        </h3>

        {step === 'asking' && (
          <div className="py-10">
            <LoadingIndicator label="Checking whether Claude is in" />
          </div>
        )}

        {step === 'connect' && (
          <>
            <div className="app-scroll -mx-6 min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-2">
              <ConnectBrief />
              <p className="m-0 mt-2 text-[13px] text-muted">Made by a student at LUMS.</p>
              {help && (
                <div
                  ref={helpRef}
                  id="claude-sheet-help"
                  tabIndex={-1}
                  role="group"
                  aria-label="If it looks different, or it didn't work"
                  className="mt-4 border-t border-line pt-4 outline-none"
                >
                  <ConnectHelp />
                </div>
              )}
            </div>
            <div className="shrink-0 border-t border-line pt-3">
              {opened ? (
                <button
                  type="button"
                  onClick={() => setFace('send')}
                  className="min-h-[48px] w-full rounded-[10px] bg-primary px-6 text-[15px] font-medium text-primary-contrast"
                >
                  I allowed it, go to step 2
                </button>
              ) : (
                <OpenClaudeLink onOpen={() => setOpened(true)} />
              )}
              <p role="status" className="m-0 mt-2 text-center text-[13px] leading-[1.45] text-ink-soft">
                {opened ? 'Finish in Claude first, then come back here.' : 'Then come back to this page for step 2.'}
              </p>
              <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-5">
                <button
                  type="button"
                  aria-expanded={help}
                  aria-controls={help ? 'claude-sheet-help' : undefined}
                  onClick={() => setHelp((on) => !on)}
                  className={QUIET_LINK}
                >
                  <span className="hand-underline">It didn&apos;t work</span>
                </button>
                {opened ? (
                  <a href={ADD_TO_CLAUDE_URL} target="_blank" rel="noreferrer" className={QUIET_LINK}>
                    <span className="hand-underline">Open Claude again</span>
                  </a>
                ) : (
                  <button type="button" onClick={() => setFace('send')} className={QUIET_LINK}>
                    <span className="hand-underline">I&apos;ve already done this</span>
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {step === 'send' && outline && copied && <WatchOutline onArrive={setArrived} />}
        {step === 'send' && quiz && copied && <WatchQuiz onArrive={setArrived} />}

        {landed && 'quizId' in landed && (
          <>
            <p className="m-0 font-serif text-[15px] leading-[1.5] text-ink-soft">{landed.title}</p>
            <Link
              href={`/notes/quiz?q=${encodeURIComponent(landed.quizId)}`}
              onClick={onClose}
              className="mt-5 flex min-h-[48px] items-center justify-center rounded-[10px] bg-primary px-6 text-[15px] font-medium text-primary-contrast"
            >
              Take it
            </Link>
          </>
        )}

        {landed && !('quizId' in landed) && (
          <>
            <p className="m-0 font-serif text-[15px] leading-[1.5] text-ink-soft">
              Check the dates against your outline. If the course page shows how the course is graded,
              check that too and press Accept.
            </p>
            <Link
              href={landed.courseId ? `/courses/${landed.courseId}` : '/tasks'}
              onClick={onClose}
              className="mt-5 flex min-h-[48px] items-center justify-center rounded-[10px] bg-primary px-6 text-[15px] font-medium text-primary-contrast"
            >
              {landed.count === 1 ? 'See it' : 'See them'}
            </Link>
            <button
              type="button"
              onClick={() => {
                setArrived(null);
                setCopied(null);
              }}
              className={`${QUIET_LINK} self-center`}
            >
              <span className="hand-underline">Add another outline</span>
            </button>
          </>
        )}

        {step === 'send' && !landed && (
          <>
            <div className="app-scroll -mx-6 min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-3">
              <p className="m-0 font-serif text-[15px] leading-[1.5] text-ink-soft">
                {outline ? (
                  <>
                    Start a new chat in Claude and attach{' '}
                    {view.course ? `your ${view.course} outline` : 'one course outline'}. A PDF or a
                    clear photo both work. Then send this message:
                  </>
                ) : (
                  'Send this message in a new chat in Claude:'
                )}
              </p>
              <pre
                ref={promptRef}
                tabIndex={0}
                aria-label="The message for Claude"
                className="app-scroll m-0 mt-3 max-h-[36vh] overflow-y-auto whitespace-pre-wrap rounded-[10px] border border-line bg-paper px-4 py-3 font-serif text-[14.5px] leading-[1.55] text-ink"
              >
                {view.prompt}
              </pre>
              <SheetNote title="Claude may ask before it uses Akada">
                Press Allow once. Always allow means it stops asking.
              </SheetNote>
              <SheetNote title="If Claude does not know Akada">
                In that chat press +, then Connectors, and switch Akada on. Not in the list?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setOpened(false);
                    setFace('connect');
                  }}
                  className="hand-underline bg-transparent p-0 text-ink"
                >
                  Let Claude in again
                </button>
                .
              </SheetNote>
              {outline && (
                <p className="m-0 mt-4 border-t border-line pt-3 font-serif text-[14px] leading-[1.55] text-ink-soft">
                  When Claude has finished, come back here. Check the dates in{' '}
                  <Link href="/tasks" onClick={onClose} className="hand-underline text-ink">Tasks</Link>{' '}
                  against your outline, and accept the grading on{' '}
                  <Link href="/courses" onClick={onClose} className="hand-underline text-ink">the course page</Link>.
                  {' '}On a free Claude account, one course at a time works best.
                </p>
              )}
            </div>
            <div className="shrink-0 border-t border-line pt-3">
              <button
                type="button"
                onClick={copyAndOpen}
                className="min-h-[48px] w-full rounded-[10px] bg-primary px-4 text-[15px] font-medium text-primary-contrast"
              >
                Copy it and open Claude
              </button>
              <p role="status" className="m-0 mt-2 min-h-[19px] text-center text-[13px] leading-[1.45] text-ink-soft">
                {copied === 'yes' &&
                  (outline
                    ? 'Copied. In Claude: attach the outline, paste, send.'
                    : 'Copied. In Claude: paste it and send.')}
                {(copied === 'blocked' || copied === 'failed') && (
                  <>
                    {copied === 'blocked'
                      ? 'Copied, but Claude did not open. '
                      : 'It did not copy. The words are selected above, so copy them by hand. Then '}
                    <a href={CLAUDE_NEW_CHAT} target="_blank" rel="noreferrer" className="hand-underline text-ink">
                      {copied === 'blocked' ? 'Open Claude' : 'open Claude'}
                    </a>
                    .
                  </>
                )}
              </p>
            </div>
          </>
        )}

        {/* Last, so the pointer finds it top right and Tab finds it after the
            thing the sheet is for. */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 grid h-11 w-11 place-items-center bg-transparent text-[20px] text-muted hover:text-ink"
        >
          <span aria-hidden>×</span>
          <span className="sr-only">Close</span>
        </button>
      </section>
    </div>
  );
}

type Arrival = OutlineArrival | QuizArrival;

interface QuizArrival {
  quizId: string;
  title: string;
}

interface OutlineArrival {
  count: number;
  /** The course, when everything went into one. */
  courseId: string | null;
  code: string | null;
}

/**
 * Up while the reader is away in Claude with the outline message. Whatever is
 * on the task list now and was not when they left is what Claude added, so
 * they come back to that rather than to the instructions they have followed.
 */
function WatchOutline({ onArrive }: { onArrive: (arrival: Arrival) => void }) {
  const { tasks, isLoading, revalidate } = useTasks();
  const { courses } = useCourses();
  const before = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (isLoading) return;
    if (!before.current) {
      before.current = new Set(tasks.map((task) => task.id));
      return;
    }
    const fresh = tasks.filter((task) => !before.current?.has(task.id));
    if (fresh.length === 0) return;
    const ids = new Set(fresh.map((task) => task.courseId));
    const only = ids.size === 1 ? courses.find((course) => ids.has(course.id)) : undefined;
    onArrive({ count: fresh.length, courseId: only?.id ?? null, code: only?.code ?? null });
  }, [courses, isLoading, onArrive, tasks]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void revalidate();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [revalidate]);

  return null;
}

/** The same for a quiz: up until the one Claude was asked for is on the shelf. */
function WatchQuiz({ onArrive }: { onArrive: (arrival: Arrival) => void }) {
  const { quizzes, loaded, revalidate } = useQuizzes();
  const before = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!loaded) return;
    if (!before.current) {
      before.current = new Set(quizzes.map((q) => q.id));
      return;
    }
    const fresh = quizzes.find((q) => !before.current?.has(q.id));
    if (fresh) onArrive({ quizId: fresh.id, title: fresh.title });
  }, [loaded, onArrive, quizzes]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void revalidate();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [revalidate]);

  return null;
}

/** A thing Claude may do that would otherwise be a surprise. */
function SheetNote({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-3.5 border-l-2 border-line-strong pl-3.5 font-serif text-[14px] leading-[1.5]">
      <p className="m-0 font-semibold text-ink">{title}</p>
      <p className="m-0 text-ink-soft">{children}</p>
    </div>
  );
}
