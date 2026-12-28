'use client';

import {
  HABIT_MIN_BLOCKS,
  HABIT_MIN_SITTINGS,
  HABIT_MIN_WEEKS,
  hourLabel,
  roughMinutes,
  settled,
  WEEKDAY_NAMES,
  windowLabel,
  type Habits,
} from '@/lib/progression';
import type { Course } from '@/lib/data';
import { formatHM } from '@/lib/utils';

/**
 * How you study.
 *
 * What the app has worked out about the reader's habits. One that is clear is
 * a figure beside a short phrase; one that is not yet is a dashed line saying
 * how much more it needs. Nothing on this panel is a target.
 */

export default function HabitsPanel({ habits, courses }: { habits: Habits; courses: Course[] }) {
  const sittingsLeft = Math.max(0, HABIT_MIN_SITTINGS - habits.sittings.n);
  const blocksLeft = Math.max(0, HABIT_MIN_BLOCKS - habits.blocks.n);
  const weeksLeft = Math.max(0, HABIT_MIN_WEEKS - habits.weeks);

  const rows: { key: string; figure: string | null; text: string; needs: string }[] = [
    {
      key: 'sitting',
      figure: settled(habits.sittings) ? formatHM(habits.sittings.median) : null,
      text: 'a usual session',
      needs: after(sittingsLeft, 'session'),
    },
    {
      key: 'good',
      figure: settled(habits.sittings) ? formatHM(habits.sittings.upper) : null,
      text: 'a long session',
      needs: after(sittingsLeft, 'session'),
    },
    {
      key: 'block',
      figure: settled(habits.blocks, HABIT_MIN_BLOCKS) ? formatHM(habits.blocks.median) : null,
      // A figure read from whole sittings, because there were not enough
      // timed blocks to read, is labelled as that rather than passed off as
      // a block the app watched.
      text:
        habits.blocksFrom === 'timed'
          ? 'a usual block'
          : 'a usual time without a break',
      needs: after(blocksLeft, 'session'),
    },
    {
      key: 'peak',
      figure: habits.peak ? hourLabel(habits.peak.start + 1) : null,
      text: habits.peak
        ? `you study most ${windowLabel(habits.peak.start)}`
        : 'the hour you study most',
      needs:
        habits.sittings.n < HABIT_MIN_SITTINGS
          ? after(sittingsLeft, 'session')
          : 'no clear hour yet',
    },
    {
      key: 'day',
      figure: habits.fullestDay !== null ? WEEKDAY_NAMES[habits.fullestDay].slice(0, 3) : null,
      text: 'the day you study most',
      needs: weeksLeft > 0 ? after(weeksLeft, 'week') : 'no clear day yet',
    },
    {
      key: 'break',
      figure:
        settled(habits.breaks.taken, HABIT_MIN_BLOCKS) &&
        settled(habits.breaks.meant, HABIT_MIN_BLOCKS)
          ? `${roughMinutes(habits.breaks.meant.median)} → ${roughMinutes(habits.breaks.taken.median)}m`
          : null,
      text: 'breaks: planned, then taken',
      needs: after(Math.max(0, HABIT_MIN_BLOCKS - habits.breaks.taken.n), 'break'),
    },
  ];

  const courseRows = courses
    .map((course) => ({ course, habit: habits.byCourse.get(course.id) }))
    .filter((r) => r.habit && settled(r.habit.blocks, HABIT_MIN_BLOCKS));

  return (
    <section className="deckle border border-line bg-paper px-[var(--density-gutter)] pt-5 pb-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 font-serif text-[20px] font-medium">How you study</h2>
        <span className="text-[12.5px] text-muted">
          from <span className="font-mono not-italic text-ink">{habits.sittings.n}</span>{' '}
          {habits.sittings.n === 1 ? 'session' : 'sessions'}
          {habits.timedSittings > 0 && habits.timedSittings < habits.sittings.n && (
            <>
              {' · '}
              <span className="font-mono not-italic text-ink">{habits.timedSittings}</span> with
              the timer
            </>
          )}
        </span>
      </div>

      <div className="mt-3 grid gap-x-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col">
          {rows.map((row) => (
            <div
              key={row.key}
              className="flex items-baseline gap-4 border-b border-dashed border-line py-3 last:border-b-0"
            >
              {row.figure ? (
                <span className="w-[76px] shrink-0 font-mono text-[13px] font-semibold tabular-nums text-ink">
                  {row.figure}
                </span>
              ) : (
                <span
                  aria-hidden
                  className="mt-[7px] h-[3px] w-[76px] shrink-0 rounded-[1px] border-t border-dashed border-line-strong"
                />
              )}
              <span
                className={`text-[13.5px] leading-snug ${
                  row.figure ? 'text-ink-soft' : 'text-muted'
                }`}
              >
                {row.figure ? row.text : `${row.text} · ${row.needs}`}
              </span>
            </div>
          ))}
        </div>

        {courseRows.length > 0 && (
          <div className="mt-3 border-t border-line pt-4 lg:mt-0 lg:border-t-0 lg:pt-3">
            <div className="flex flex-col gap-2.5">
              <p className="eyebrow m-0">By course</p>
              {courseRows.map(({ course, habit }) => (
                <div key={course.id} className="flex items-baseline gap-3 text-[12px]">
                  <span
                    className="eyebrow w-[76px] shrink-0 truncate !text-ink-soft"
                  >
                    {course.code}
                  </span>
                  <span className="text-ink-soft">
                    {'usually '}
                    <span className="font-mono text-ink">
                      {roughMinutes(habit!.blocks.median)}m
                    </span>
                    {habit!.pagesPerHour && (
                      <>
                        {' · '}
                        <span className="font-mono text-ink">{habit!.pagesPerHour}</span> pages an
                        hour
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function after(n: number, unit: string): string {
  if (n <= 0) return 'almost ready';
  return `needs ${n} more ${unit}${n === 1 ? '' : 's'}`;
}
