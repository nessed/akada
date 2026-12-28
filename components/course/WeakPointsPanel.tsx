'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { Course, WeakPoint } from '@/lib/data';
import { useClaudeSheet } from '@/components/claude/ClaudeSheet';
import { useNotice } from '@/components/Notice';
import { useUndo } from '@/components/Undo';
import { weakPointsPrompt } from '@/lib/claude-asks';
import { deleteWeakPointOptimistic, setWeakPointStatusOptimistic, useNotes, useQuizzes, useTasks, useWeakPoints } from '@/lib/data-hooks';
import { rankWeakPoints, WORST } from '@/lib/weak-points';

/**
 * What this course keeps going wrong, as Claude found it marking quizzes: the
 * worst five, one button that has Claude quiz the student on exactly those,
 * and the rest behind "Show all". A right answer on that quiz marks its point
 * fixed; one can also be marked fixed by hand, with an undo, and put back
 * from the fixed list. One that should never have been logged can be deleted
 * outright, which takes two taps.
 */
export default function WeakPointsPanel({ course }: { course: Course }) {
  const { weakPoints, loaded, available } = useWeakPoints();
  const claude = useClaudeSheet();
  const [showFixed, setShowFixed] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const mine = useMemo(() => weakPoints.filter((w) => w.courseId === course.id), [weakPoints, course.id]);
  const open = useMemo(() => rankWeakPoints(mine.filter((w) => w.status === 'open')), [mine]);
  const fixed = useMemo(
    () => mine.filter((w) => w.status === 'fixed').sort((a, b) => (b.fixedAt ?? '').localeCompare(a.fixedAt ?? '')),
    [mine],
  );
  const worst = open.slice(0, WORST);
  const rest = open.slice(WORST);

  // Nothing to show until Claude has recorded something for this course: an
  // empty panel explaining a feature is one more section on a page already
  // too deep.
  if (!loaded || !available || mine.length === 0) return null;

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3 pb-2">
        <p className="eyebrow m-0">
          Weak points
          {open.length > 0 && <span className="ml-1.5 font-mono tracking-normal text-ink-soft">{open.length}</span>}
        </p>
        {fixed.length > 0 && (
          <button
            type="button"
            aria-expanded={showFixed}
            onClick={() => setShowFixed((current) => !current)}
            className="-my-3 -mr-2.5 h-11 rounded-[10px] px-2.5 text-[12px] font-medium text-ink-soft transition-colors hover:bg-bg-tint hover:text-ink"
          >
            {showFixed ? 'Hide fixed' : 'Show fixed'} {fixed.length}
          </button>
        )}
      </div>

      <div className="-mx-4">
        {worst.map((point) => <WeakPointRow key={point.id} point={point} />)}
        {open.length === 0 && <p className="m-0 px-4 py-3 text-[13.5px] text-muted">All fixed.</p>}

        {worst.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-soft px-4 pt-3">
            <button
              type="button"
              onClick={() =>
                claude.ask({
                  does: 'Claude makes a quiz on these weak points and sends it to Akada. The ones you get right are marked fixed.',
                  prompt: weakPointsPrompt(course.code, worst),
                })
              }
              className="h-11 rounded-[10px] border border-line-strong px-4 text-[13px] font-medium text-ink transition-colors hover:bg-bg-tint"
            >
              {worst.length === 1 ? 'Quiz me on this' : 'Quiz me on these'}
            </button>
            {rest.length > 0 && (
              <button
                type="button"
                aria-expanded={showAll}
                onClick={() => setShowAll((current) => !current)}
                className="h-11 bg-transparent px-1 text-[13px] text-muted transition-colors hover:text-ink"
              >
                {showAll ? 'Show fewer' : `Show all ${open.length}`}
              </button>
            )}
          </div>
        )}

        {showAll && rest.length > 0 && (
          <div className="mt-3">
            {rest.map((point) => <WeakPointRow key={point.id} point={point} />)}
          </div>
        )}
        {showFixed && (
          <div className="mt-3">
            <p className="eyebrow m-0 px-4 pb-1 pt-3 text-muted">Fixed</p>
            {fixed.map((point) => <WeakPointRow key={point.id} point={point} />)}
          </div>
        )}
      </div>
    </section>
  );
}

function WeakPointRow({ point }: { point: WeakPoint }) {
  const { notify } = useNotice();
  const { offer } = useUndo();
  const [busy, setBusy] = useState(false);
  const source = useSource(point);
  const [confirming, setConfirming] = useState(false);
  const isFixed = point.status === 'fixed';

  // The second tap has to come soon after the first, or it stands down.
  useEffect(() => {
    if (!confirming) return;
    const timer = window.setTimeout(() => setConfirming(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirming]);

  async function remove() {
    if (busy) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setBusy(true);
    try {
      await deleteWeakPointOptimistic(point.id);
    } catch (error) {
      console.error('Failed to delete the weak point:', error);
      notify(error instanceof Error ? error.message : 'That did not delete.');
      setBusy(false);
      setConfirming(false);
    }
  }

  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      await setWeakPointStatusOptimistic(point.id, isFixed ? 'open' : 'fixed');
      if (!isFixed) {
        offer({
          label: `Fixed: ${point.summary}`,
          restore: () => setWeakPointStatusOptimistic(point.id, 'open'),
        });
      }
    } catch (error) {
      console.error('Failed to update the weak point:', error);
      notify(error instanceof Error ? error.message : 'That did not save.');
    } finally {
      setBusy(false);
    }
  }

  const facts = [
    point.section && <span key="n">{`§\u00a0${point.section}`}</span>,
    point.pageRef && <span key="p">{point.pageRef}</span>,
    point.confusion && <span key="c">{point.confusion}</span>,
    source &&
      (source.href ? (
        <Link key="s" href={source.href} className="hand-underline text-ink-soft no-underline">
          {source.label}
        </Link>
      ) : (
        <span key="s">{source.label}</span>
      )),
  ].filter(Boolean);

  // On a phone the two buttons go under the text, where the summary keeps
  // the width and each is a full 44px to press.
  const action =
    'h-9 shrink-0 rounded-[8px] px-2 text-[12.5px] transition-opacity hover:text-ink focus-visible:opacity-100 disabled:opacity-40 touch:h-11';
  return (
    <div className={`group flex flex-wrap items-start gap-x-3 border-t border-line-soft px-4 py-2.5 md:flex-nowrap ${isFixed ? 'opacity-55' : ''}`}>
      <span
        className="tnum w-[30px] shrink-0 pt-[3px] font-mono text-[11.5px] text-ink-soft"
        title={`Missed ${point.timesMissed} ${point.timesMissed === 1 ? 'time' : 'times'}`}
      >
        ×{point.timesMissed}
      </span>
      <span className="min-w-0 flex-1 basis-[calc(100%-42px)] md:basis-0">
        <span className="block break-words font-serif text-[14px] leading-[1.45] text-ink">{point.summary}</span>
        {facts.length > 0 && (
          <span className="mt-0.5 block text-[12.5px] leading-[1.5] text-muted">
            {facts.flatMap((part, i) => (i ? [<span key={`d${i}`}> · </span>, part] : [part]))}
          </span>
        )}
      </span>
      <span className="ml-[34px] flex shrink-0 gap-1 max-md:basis-full md:ml-0">
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          title={isFixed ? 'Put it back on the list' : 'You get this right now'}
          className={`${action} text-ink-soft md:mouse:opacity-0 md:group-hover:opacity-100`}
        >
          {isFixed ? 'Reopen' : 'Fixed'}
        </button>
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          title={confirming ? 'Tap again to delete it for good' : 'Delete it, it should not be here'}
          className={`${action} ${
            confirming ? 'text-prioritySoft' : 'text-muted md:mouse:opacity-0 md:group-hover:opacity-100'
          }`}
        >
          {confirming ? 'Tap again' : 'Delete'}
        </button>
      </span>
    </div>
  );
}

/** Where a weak point came from: its quiz, else the note on its task, else the task by name. */
function useSource(point: WeakPoint): { label: string; href: string | null } | null {
  const { quizzes } = useQuizzes();
  const { notes } = useNotes();
  const { tasks } = useTasks();
  return useMemo(() => {
    const quiz = point.quizId ? quizzes.find((q) => q.id === point.quizId) : undefined;
    if (quiz) return { label: quiz.title, href: `/notes/quiz?q=${encodeURIComponent(quiz.id)}` };
    if (!point.taskId) return null;
    const note = notes.find((n) => n.taskId === point.taskId);
    if (note) return { label: note.title, href: `/notes?n=${encodeURIComponent(note.id)}` };
    const task = tasks.find((t) => t.id === point.taskId);
    return task ? { label: task.title, href: null } : null;
  }, [point.quizId, point.taskId, quizzes, notes, tasks]);
}
