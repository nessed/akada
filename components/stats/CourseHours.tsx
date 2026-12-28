'use client';

import Link from 'next/link';
import type { CourseStanding } from '@/lib/stats-lens';
import { daysBetween, formatHM, isoDate } from '@/lib/utils';

/**
 * The hours on each course, over this week or the whole semester.
 *
 * Each course with time on it gets a line: its hours, and a rule in its
 * colour with a pencil tick where its goal falls, all on one scale, so the
 * longest rule is the course that got the most. The courses with nothing in
 * the stretch are named in one sentence under them rather than drawn as a
 * list of empty rules. Nothing here is a percentage.
 */
export default function CourseHours({
  standings,
  goalWeeks,
  name,
}: {
  standings: CourseStanding[];
  /** How many weeks of goal the stretch asks for: one, for this week. */
  goalWeeks: number;
  /** The stretch in a sentence: "this week". */
  name: string;
}) {
  const today = isoDate();
  const goalOf = (s: CourseStanding) => Math.max(0, s.course.weeklyGoalHours || 0) * 3600 * goalWeeks;
  const studied = standings.filter((s) => s.seconds > 0).sort((a, b) => b.seconds - a.seconds);
  const left = standings.filter((s) => s.seconds === 0);
  const scale = Math.max(1, ...studied.map((s) => Math.max(s.seconds, goalOf(s))));

  return (
    <>
      <ul className="m-0 list-none p-0">
        {studied.map((s) => {
          const goal = goalOf(s);
          const since = s.lastStudied ? daysBetween(s.lastStudied, today) : null;
          return (
            <li key={s.course.id} className="border-b border-dashed border-line last:border-0">
              <Link
                href={`/courses/${s.course.id}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2.5 py-3.5 text-ink no-underline md:grid-cols-[220px_minmax(0,1fr)_84px]"
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="course-rule" style={{ '--c': s.course.color } as React.CSSProperties} />
                    <span className="eyebrow text-ink-soft">{s.course.code}</span>
                  </span>
                  <span className="mt-0.5 block truncate font-serif text-[14.5px] font-medium">{s.course.name}</span>
                </span>

                <span className="order-3 col-span-2 md:order-none md:col-span-1">
                  <span className="relative block h-[12px]" aria-hidden>
                    <span className="absolute inset-x-0 top-[5.5px] block h-px bg-line-soft" />
                    <span
                      className="absolute left-0 top-[4.5px] block h-[3px] rounded-full"
                      style={{ width: `${Math.max(1.5, (s.seconds / scale) * 100)}%`, background: s.course.color }}
                    />
                    {goal > 0 && (
                      <span
                        className="absolute top-0 block h-full w-px bg-ink-soft"
                        style={{ left: `calc(${(goal / scale) * 100}% - 0.5px)` }}
                      />
                    )}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-x-3 text-[12px] text-muted">
                    {goal > 0 && (
                      <span>
                        goal <span className="font-mono text-ink-soft">{formatHM(goal)}</span>
                      </span>
                    )}
                    <span>
                      <span className="font-mono text-ink-soft">{s.sittings}</span>{' '}
                      {s.sittings === 1 ? 'session' : 'sessions'}
                    </span>
                    {since !== null && since > 1 && <span>last studied {since} days ago</span>}
                  </span>
                </span>

                <span className="text-right font-mono text-[18px] font-semibold leading-none tabular-nums tracking-[-0.02em]">
                  {formatHM(s.seconds)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {left.length > 0 && (
        <p className={`m-0 py-3 text-[13px] leading-[1.5] text-muted ${studied.length > 0 ? 'border-t border-dashed border-line' : ''}`}>
          Not studied {name}: {left.map((s) => s.course.code).join(', ')}
        </p>
      )}
    </>
  );
}
