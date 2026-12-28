'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { Course } from '@/lib/data';
import type { TermWeek } from '@/lib/stats-lens';
import { formatHM } from '@/lib/utils';

/** Weeks shown before the rest are asked for. */
const SHOWN = 8;
const COLUMNS = 'md:grid-cols-[96px_112px_72px_minmax(0,1fr)_16px]';

/**
 * The semester a line a week, newest at the top: the days with study on
 * them, the hours, and a stroke in the colour of every course studied. A
 * week opens to each course's hours beside its weekly goal.
 */
export default function WeekTable({ weeks, courses }: { weeks: TermWeek[]; courses: Course[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const byId = new Map(courses.map((c) => [c.id, c]));
  const newest = [...weeks].reverse();
  const shown = all ? newest : newest.slice(0, SHOWN);

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="m-0 font-serif text-[17px] font-medium">Week by week</h3>
        <span className="text-[12px] text-muted">Press a week to open it</span>
      </div>

      <div aria-hidden className={`mt-3 hidden items-center gap-x-5 border-b border-line pb-2 md:grid ${COLUMNS}`}>
        <span className="eyebrow">Week</span>
        <span className="eyebrow">Days</span>
        <span className="eyebrow">Hours</span>
        <span className="eyebrow">Courses</span>
        <span />
      </div>

      <ul className="m-0 mt-1 list-none p-0 md:mt-0">
        {shown.map((week) => (
          <Row
            key={week.start}
            week={week}
            byId={byId}
            open={open === week.start}
            onToggle={() => setOpen(open === week.start ? null : week.start)}
          />
        ))}
      </ul>

      {newest.length > SHOWN && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="hand-underline mt-1 bg-transparent px-0.5 py-2 text-[13px] text-ink-soft touch:min-h-11"
        >
          {all ? 'Show fewer weeks' : `Show all ${newest.length} weeks`}
        </button>
      )}
    </div>
  );
}

function Row({
  week,
  byId,
  open,
  onToggle,
}: {
  week: TermWeek;
  byId: Map<string, Course>;
  open: boolean;
  onToggle: () => void;
}) {
  const date = new Date(week.start + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const studied = [...week.byCourse].sort((a, b) => b[1] - a[1]);
  const name = week.current ? 'This week' : week.n ? `Week ${week.n}` : 'Break';

  return (
    <li className="border-b border-dashed border-line last:border-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={`${name}, from ${date}: ${week.seconds > 0 ? `${formatHM(week.seconds)} on ${week.days} ${week.days === 1 ? 'day' : 'days'}` : 'nothing studied'}`}
        className={`grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto_16px] items-center gap-x-3 gap-y-2 bg-transparent py-3 text-left md:gap-x-5 ${COLUMNS}`}
      >
        <span className="min-w-0 whitespace-nowrap">
          <span className="text-[13.5px] text-ink">{name}</span>
          <span className="ml-2 text-[12.5px] text-muted md:ml-0 md:block">{date}</span>
        </span>

        {/* Monday to Sunday, inked on the days with study on them. */}
        <span className="order-4 col-span-2 flex items-center gap-[3px] md:order-none md:col-span-1" aria-hidden>
          {week.byDay.map((seconds, i) => (
            <span
              key={i}
              className="block h-[8px] w-[13px] rounded-[2px] md:h-[12px]"
              style={{ background: seconds > 0 ? 'var(--ink-soft)' : 'var(--bg-tint)' }}
            />
          ))}
        </span>

        <span className="order-2 text-right font-mono text-[14px] font-semibold tabular-nums text-ink md:order-none md:text-left">
          {week.seconds > 0 ? formatHM(week.seconds) : <span className="font-normal text-muted">0m</span>}
        </span>

        <span className="hidden flex-wrap items-center gap-[3px] md:flex" aria-hidden>
          {studied.map(([courseId]) => (
            <span
              key={courseId}
              className="block h-[3px] w-[14px] rounded-[1px]"
              style={{ background: byId.get(courseId)?.color ?? 'var(--muted)' }}
            />
          ))}
        </span>

        <svg
          aria-hidden
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`order-3 text-muted transition-transform md:order-none ${open ? 'rotate-180' : ''}`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="animate-settle mb-3 rounded-[10px] bg-bg-tint px-4 py-3">
          {studied.length === 0 && <p className="m-0 text-[13px] text-ink-soft">Nothing studied this week.</p>}
          {studied.length > 0 && (
            <ul className="m-0 list-none p-0">
              {studied.map(([courseId, seconds]) => {
                const course = byId.get(courseId);
                return (
                  <li key={courseId} className="flex items-baseline gap-3 py-1.5">
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="course-rule" style={{ '--c': course?.color } as React.CSSProperties} />
                      {course ? (
                        <Link href={`/courses/${course.id}`} className="min-w-0 truncate text-[13px] text-ink no-underline hover:underline">
                          {course.code}
                          <span className="ml-2 hidden font-serif text-ink-soft sm:inline">{course.name}</span>
                        </Link>
                      ) : (
                        <span className="text-[13px] text-ink-soft">Course</span>
                      )}
                    </span>
                    <span className="shrink-0 font-mono text-[12.5px] tabular-nums text-ink">{formatHM(seconds)}</span>
                    {course && course.weeklyGoalHours > 0 && (
                      <span className="w-[74px] shrink-0 text-right text-[12px] text-muted">
                        goal <span className="font-mono tabular-nums">{formatHM(course.weeklyGoalHours * 3600)}</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {week.tasksDone > 0 && (
            <p className="m-0 mt-1.5 text-[13px] text-ink-soft">
              <span className="font-mono tabular-nums">{week.tasksDone}</span> {week.tasksDone === 1 ? 'task' : 'tasks'} finished
            </p>
          )}
        </div>
      )}
    </li>
  );
}
