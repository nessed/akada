'use client';

import Link from 'next/link';
import type { Semester, Session, Task } from '@/lib/data';
import { nextTerm } from '@/lib/terms';
import { formatHM, isoDate, totalSeconds } from '@/lib/utils';

/**
 * Up next's place once the term is over and nothing dated is left in it.
 *
 * Today went on offering week sixteen of sixteen, with a goal unmet and an
 * October quiz overdue, for as long as the next term took to be set up. A
 * finished term owes nothing, so this says it is finished, what was put into
 * it, and the one thing there is to do next. The figures are totals, never a
 * verdict on them.
 */
export default function BetweenTerms({
  semester,
  sessions,
  tasks,
}: {
  semester: Semester;
  sessions: Session[];
  tasks: Task[];
}) {
  const next = nextTerm(isoDate(), semester.label);
  const open = tasks.filter((t) => !t.completed && t.kind !== 'exam').length;
  // Weekday, day, month, assembled the way Today's own date line is.
  const starts = new Date(next.start + 'T12:00:00');
  const day = [
    starts.toLocaleDateString(undefined, { weekday: 'long' }),
    starts.getDate(),
    starts.toLocaleDateString(undefined, { month: 'long' }),
  ].join(' ');

  return (
    <section>
      <p className="eyebrow m-0 text-ink-soft">Between terms</p>
      <p className="m-0 mt-3 max-w-[560px] font-serif text-[22px] leading-[1.3] tracking-[-0.01em] text-ink">
        {semester.label} is behind you.
      </p>
      <p className="m-0 mt-1.5 max-w-[560px] font-serif text-[14px] italic leading-[1.55] text-muted">
        {sessions.length > 0 && (
          <>
            <Figure>{formatHM(totalSeconds(sessions))}</Figure> over <Figure>{sessions.length}</Figure>{' '}
            {sessions.length === 1 ? 'sitting' : 'sittings'}.{' '}
          </>
        )}
        {next.label} {next.start <= isoDate() ? 'is under way' : `starts on ${day}`}.
      </p>

      <div className="mt-6 grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center">
        <Link
          href="/settings?start=term#term"
          className="inline-flex h-11 items-center justify-center rounded-[10px] bg-primary px-4 text-[13px] font-medium text-primary-contrast no-underline"
        >
          Start {next.label}
        </Link>
        <Link
          href="/stats"
          className="inline-flex h-11 items-center justify-center rounded-[10px] border border-line-strong px-4 text-[13px] font-medium text-ink no-underline transition-colors hover:bg-bg-tint"
        >
          Look back
        </Link>
      </div>

      {open > 0 && (
        <p className="m-0 mt-4 font-serif text-[12.5px] italic text-muted">
          <Link href="/tasks" className="text-muted underline decoration-line-strong underline-offset-2 hover:text-ink">
            {open} open {open === 1 ? 'task stays' : 'tasks stay'}
          </Link>{' '}
          with {semester.label}. Nothing carries over.
        </p>
      )}
    </section>
  );
}

function Figure({ children }: { children: React.ReactNode }) {
  return <span className="font-mono text-[12.5px] not-italic tabular-nums text-ink">{children}</span>;
}
