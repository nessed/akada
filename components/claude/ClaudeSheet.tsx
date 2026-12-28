'use client';

import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CLAUDE_PAGE } from '@/lib/claude-page';
import ConnectSteps from '@/components/claude/ConnectSteps';
import { useLeaving } from '@/components/Leaving';
import { useClaudeConnected } from '@/lib/use-claude-connected';

/**
 * What a Claude button hands over: one line on what Claude will do with it,
 * and the exact words it will be given.
 */
export interface ClaudeAsk {
  /** "Claude reads your outline and puts every deadline into ECON 100." */
  does: string;
  /** The prompt, exactly as it will be copied. */
  prompt: string;
  /** Outline imports need a return path to check dates and accept grading. */
  reviewOutline?: boolean;
}

interface ClaudeSheetApi {
  ask: (request: ClaudeAsk) => void;
}

const ClaudeSheetContext = createContext<ClaudeSheetApi | null>(null);

/**
 * Every "ask Claude" in the app, as one sheet.
 *
 * Claude used to turn up as six different behaviours: a link to a docs page,
 * a toast saying something had been copied, a prompt hidden behind "read the
 * prompt first", a button that silently copied. None of them said what would
 * happen, or that any of it needs the connector. This sheet says what this
 * one will do in a line, shows the exact prompt it is about to copy, and
 * says what has to be true for it to work, so after the first time a
 * reader knows what every Claude button in the app does.
 *
 * An account that has never let Claude in gets the connecting steps first and
 * the prompt second, because the big Copy used to come first and a prompt
 * pasted into a Claude that has no Akada does nothing. An account that has
 * gets the prompt, and a line back to the steps.
 */
export default function ClaudeSheetProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<ClaudeAsk | null>(null);
  const ask = useCallback((request: ClaudeAsk) => setCurrent(request), []);
  return (
    <ClaudeSheetContext.Provider value={{ ask }}>
      {children}
      <ClaudeSheet request={current} onClose={() => setCurrent(null)} />
    </ClaudeSheetContext.Provider>
  );
}

export function useClaudeSheet(): ClaudeSheetApi {
  const api = useContext(ClaudeSheetContext);
  if (!api) throw new Error('useClaudeSheet must be used inside ClaudeSheetProvider');
  return api;
}

function ClaudeSheet({ request, onClose }: { request: ClaudeAsk | null; onClose: () => void }) {
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  const promptRef = useRef<HTMLPreElement | null>(null);
  const [shown, leaving] = useLeaving(request);
  const view = request ?? shown;
  const connected = useClaudeConnected(Boolean(view));
  const [already, setAlready] = useState(false);
  const first = connected !== true && !already;

  useEffect(() => {
    if (request) setCopied(null);
  }, [request]);

  useEffect(() => {
    if (!request) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [request, onClose]);

  if (!view) return null;

  /* The clipboard write has to happen in the click's own task or Safari
     treats it as untrusted, so nothing is awaited before it. */
  async function copy() {
    if (!view) return;
    try {
      await navigator.clipboard.writeText(view.prompt);
      setCopied('yes');
    } catch {
      // The words are on the sheet; select them by hand.
      setCopied('failed');
      const node = promptRef.current;
      if (node) {
        const range = document.createRange();
        range.selectNodeContents(node);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
    }
  }

  return (
    <div className={`sheet-lift fixed inset-0 z-[90] flex items-end ${leaving ? 'sheet-leaving' : 'animate-fade-in'}`}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 scrim backdrop-blur-sm" />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="claude-sheet-does"
        className="relative flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-bg px-6 pt-3.5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] animate-slide-up md:mx-auto md:max-w-xl"
      >
        <div className="mx-auto mb-[18px] h-1 w-9 shrink-0 rounded-full bg-line-strong" />
        <p className="eyebrow m-0">Ask Claude</p>
        <h3
          id="claude-sheet-does"
          className="m-0 mt-2 font-serif text-[20px] font-medium leading-[1.3] tracking-[-0.01em] text-ink"
        >
          {view.does}
        </h3>

        <div className="app-scroll -mx-6 min-h-0 flex-1 overflow-y-auto overscroll-contain px-6">
        {first && (
          <section className="mt-5 border-t border-line pt-4">
            <div className="flex items-baseline justify-between gap-4">
              <p className="eyebrow m-0 text-ink-soft">First: link Claude to Akada</p>
              <button
                type="button"
                onClick={() => setAlready(true)}
                className="hand-underline shrink-0 bg-transparent py-1 font-serif text-[13px] text-muted"
              >
                I&apos;ve linked it
              </button>
            </div>
            <div className="legal-prose mt-3 [&_li]:!text-[15px]">
              <ConnectSteps />
            </div>
          </section>
        )}

        <p className="eyebrow m-0 mt-5 text-ink-soft">
          {first ? 'Next: copy this message for Claude' : 'Your message for Claude'}
        </p>
        <pre
          ref={promptRef}
          tabIndex={0}
          className="app-scroll m-0 mt-2 max-h-[34vh] min-h-[96px] overflow-y-auto whitespace-pre-wrap rounded-[10px] border border-line bg-paper px-4 py-3 font-serif text-[13.5px] leading-[1.6] text-ink-soft"
        >
          {view.prompt}
        </pre>
        {view.reviewOutline && (
          <section className="mt-5 border-t border-line pt-4">
            <p className="eyebrow m-0 text-ink-soft">After Claude has added your deadlines</p>
            <p className="m-0 mt-2 font-serif text-[14px] leading-[1.55] text-ink-soft">
              Come back here and check the dates against your outline. Add any dates
              Claude could not find, then review the suggested grading on your course page.
            </p>
            <div className="mt-2 flex flex-wrap gap-x-5">
              <Link href="/tasks" onClick={onClose} className="hand-underline inline-flex min-h-[44px] items-center font-serif text-[14px] text-ink">
                Check deadlines
              </Link>
              <Link href="/courses" onClick={onClose} className="hand-underline inline-flex min-h-[44px] items-center font-serif text-[14px] text-ink">
                Review course grading
              </Link>
            </div>
          </section>
        )}
        <details className="mt-4 border-t border-line pt-3">
          <summary className="cursor-pointer py-2 font-serif text-[14px] text-ink-soft">
            Claude cannot reach Akada?
          </summary>
          <p className="m-0 mt-2 font-serif text-[14px] leading-[1.55] text-ink-soft">
            In your Claude chat, press +, then Connectors, and switch Akada on.
            If you removed it or it still cannot connect,{' '}
            <Link href={`${CLAUDE_PAGE}#setup`} onClick={onClose} className="hand-underline text-ink">
              follow the connection steps again
            </Link>.
          </p>
        </details>
        </div>

        <div className="mt-4 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-[10px] border border-line-strong bg-transparent py-3.5 text-sm font-medium text-ink-soft"
          >
            Close
          </button>
          {copied === 'yes' ? (
            <a
              href="https://claude.ai/new"
              target="_blank"
              rel="noreferrer"
              className="flex-1 rounded-[10px] bg-primary px-2 py-3.5 text-center text-sm font-medium text-primary-contrast"
            >
              Open Claude to paste
            </a>
          ) : <button
            type="button"
            onClick={copy}
            className="flex-1 rounded-[10px] bg-primary py-3.5 text-sm font-medium text-primary-contrast"
          >
            Copy the message
          </button>}
        </div>
        {copied === 'failed' && (
          <p className="m-0 mt-2 font-serif text-[12.5px] italic text-muted">
            Akada could not reach the clipboard, so the words are selected above to copy by hand.
          </p>
        )}

        <p role="status" className="m-0 mt-4 border-t border-line pt-3.5 font-serif text-[13px] italic leading-[1.55] text-muted">
          {copied === 'yes' ? (
            <>
              Message copied, not sent. Open Claude, paste it{view.reviewOutline ? ', attach one course outline' : ''}, and send.
              {' '}Keep this tab open to return to your planner.{' '}
              <button type="button" onClick={copy} className="hand-underline bg-transparent py-1 not-italic text-ink">
                Copy again
              </button>
            </>
          ) : first ? (
            <>
              Switching between tabs?{' '}
              <Link href={CLAUDE_PAGE} onClick={onClose} className="hand-underline not-italic text-ink">
                The same steps on a page of their own
              </Link>
            </>
          ) : (
            <>
              Paste it into a Claude chat with Akada switched on.{' '}
              <Link href={`${CLAUDE_PAGE}#setup`} onClick={onClose} className="hand-underline not-italic text-ink">
                How to connect
              </Link>
            </>
          )}
        </p>
      </section>
    </div>
  );
}
