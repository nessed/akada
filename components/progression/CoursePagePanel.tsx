'use client';

import type { Course } from '@/lib/data';
import { MARKS_PER_PAGE, type CoursePages } from '@/lib/progression';
import { formatHM } from '@/lib/utils';
import PagesExplainer from './PagesExplainer';
import TallyMarks from './TallyMarks';

/**
 * This course's page, on the course's own screen.
 *
 * The marks sit in the margin the way they would in a notebook, the bound
 * pages behind them are a count that only ever goes up, and they
 * take the course's ink density so a course left alone for a fortnight is
 * paler than one worked yesterday. The words keep their own colour.
 *
 * Nothing here is announced anywhere. There is no notification when the ink
 * fades and no sentence in the product telling anyone a value dropped. It is
 * simply how the page looks when you next open it.
 */
export default function CoursePagePanel({
  course,
  record,
  ink,
}: {
  course: Course;
  record: CoursePages;
  ink: number | null;
}) {
  const opacity = ink === null ? 1 : 0.5 + ink * 0.5;

  return (
    <section>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="eyebrow m-0">Tallies, page {record.bound + 1}</p>
        <span className="text-[12px] tabular-nums text-muted">
          {record.bound === 0
            ? 'No full pages yet'
            : `${record.bound} ${record.bound === 1 ? 'full page' : 'full pages'}`}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <span style={{ opacity }}>
          <TallyMarks
            inked={record.onPage}
            total={MARKS_PER_PAGE}
            size={26}
            color={course.color}
          />
        </span>
        <span className="font-mono text-[12px] text-muted">
          {record.onPage} of {MARKS_PER_PAGE} tallies
        </span>
      </div>

      <p className="m-0 mt-4 text-[13px] leading-[1.6] text-muted">
        <Figure>{formatHM(record.toNextMark)}</Figure> of study to the{' '}
        {record.marks === 0 ? 'first' : 'next'} tally
        {' · '}
        <Figure>{formatHM(record.toBindSeconds)}</Figure> to fill this page
      </p>

      <PagesExplainer className="mt-4" />
    </section>
  );
}

function Figure({ children }: { children: React.ReactNode }) {
  return <span className="font-mono not-italic text-ink-soft">{children}</span>;
}
