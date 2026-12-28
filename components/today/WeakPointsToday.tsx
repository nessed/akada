'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import type { Course, Task } from '@/lib/data';
import { useWeakPoints } from '@/lib/data-hooks';
import { isoDate } from '@/lib/utils';
import { examName } from '@/lib/up-next-copy';
import { rankWeakPoints, weakPointCourses } from '@/lib/weak-points';

/** Points drawn per course here. The course page has the worst five and the quiz button. */
const TOP = 2;
const COURSES = 2;

/**
 * What the student keeps getting wrong, on Today: the two worst in each of
 * two courses, and a way to the rest. A course with an exam inside a week
 * comes first and says so. It needs no exam date to show: it used to, and in
 * finals, with no dates put in, it was blank.
 */
export default function WeakPointsToday({ tasks, courses }: { tasks: Task[]; courses: Course[] }) {
  const { weakPoints, available } = useWeakPoints();
  const today = isoDate();

  const blocks = useMemo(() => {
    const byId = new Map(courses.map((c) => [c.id, c]));
    const open = weakPoints.filter((w) => w.status === 'open' && byId.has(w.courseId));
    return weakPointCourses(open, tasks, today)
      .slice(0, COURSES)
      .map((block) => ({
        ...block,
        course: byId.get(block.courseId) as Course,
        top: rankWeakPoints(block.points).slice(0, TOP),
      }));
  }, [tasks, courses, weakPoints, today]);

  if (!available || blocks.length === 0) return null;

  return (
    <section>
      <p className="eyebrow m-0 pb-1.5">Weak points</p>

      {blocks.map(({ course, exam, days, points, top }) => (
        <div key={course.id} className="border-b border-line-soft py-2.5 last:border-b-0">
          <p className="m-0 flex items-baseline gap-2.5">
            <span className="eyebrow min-w-0 flex-1 truncate text-ink-soft">
              <span aria-hidden className="course-rule relative -top-px mr-2" style={{ ['--c' as string]: course.color }} />
              {course.code}
              {exam && <span className="ml-1.5 text-muted">{examName(exam, course)}</span>}
            </span>
            {exam && days !== null && (
              <span className={`tnum shrink-0 text-[12px] ${days <= 2 ? 'text-warn' : 'text-ink'}`}>
                {days === 0 ? 'today' : days === 1 ? '1 day' : `${days} days`}
              </span>
            )}
          </p>
          <ol className="m-0 mt-1.5 list-none p-0">
            {top.map((point) => (
              <li key={point.id} className="flex items-baseline gap-2.5 py-1">
                <span className="tnum w-[26px] shrink-0 font-mono text-[11px] text-ink-soft">×{point.timesMissed}</span>
                <span className="min-w-0 flex-1 break-words font-serif text-[13px] leading-[1.45] text-ink">
                  {point.summary}
                  {(point.section || point.pageRef) && (
                    <span className="ml-1.5 font-sans text-[12px] text-muted">
                      {[point.section && `§\u00a0${point.section}`, point.pageRef].filter(Boolean).join(', ')}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
          <Link
            href={`/courses/${encodeURIComponent(course.id)}#weak`}
            className="inline-flex min-h-11 items-center text-[12.5px] text-muted no-underline transition-colors hover:text-ink"
          >
            {points.length > top.length ? `See all ${points.length} and quiz yourself →` : 'Quiz yourself →'}
          </Link>
        </div>
      ))}
    </section>
  );
}
