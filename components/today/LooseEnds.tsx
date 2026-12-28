'use client';

import Link from 'next/link';
import type { Course, Task } from '@/lib/data';

/**
 * What is waiting on the reader and is not work: exams whose day has gone
 * that were never ticked, and grading schemes Claude proposed that sit on a
 * course page nobody has opened, and graded work with no date, which nothing
 * on Today can count down to. One line each, in the pencil's voice, at
 * the foot of the day's column, and nothing at all when there is nothing.
 */
export default function LooseEnds({
  satExams,
  undated,
  courses,
  onTickExams,
}: {
  satExams: Task[];
  undated: Task[];
  courses: Course[];
  onTickExams: () => void;
}) {
  const waiting = courses.filter((c) => c.grading?.pending);
  if (satExams.length === 0 && waiting.length === 0 && undated.length === 0) return null;

  const code = (t: Task) => courses.find((c) => c.id === t.courseId)?.code;
  const nameOf = (t: Task) => [code(t), t.title].filter(Boolean).join(' ');
  const named = satExams.slice(0, 3).map(nameOf);
  const more = satExams.length - named.length;
  const heaviest = [...undated].sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0)).slice(0, 3);
  const moreUndated = undated.length - heaviest.length;

  return (
    <section>
      <p className="eyebrow m-0 text-ink-soft">Loose ends</p>
      <ul className="m-0 mt-3 flex list-none flex-col gap-3 p-0 font-serif text-[14.5px] leading-[1.5] text-ink-soft">
        {satExams.length > 0 && (
          <li>
            {satExams.length === 1 ? 'An exam has' : `${satExams.length} exams have`} been and gone:{' '}
            <span className="italic">
              {named.join(', ')}
              {more > 0 && ` and ${more} more`}
            </span>
            .{' '}
            <button
              type="button"
              onClick={onTickExams}
              className="hand-underline bg-transparent px-0.5 text-ink touch:py-2"
            >
              {satExams.length === 1 ? 'Tick it off' : 'Tick them off'}
            </button>
          </li>
        )}
        {waiting.length > 0 && (
          <li>
            {waiting.length === 1 ? 'A grading scheme is' : 'Grading schemes are'} waiting for your yes in{' '}
            {waiting.map((c, i) => (
              <span key={c.id}>
                {i > 0 && (i === waiting.length - 1 ? ' and ' : ', ')}
                <Link
                  href={`/courses/${encodeURIComponent(c.id)}#marked`}
                  className="hand-underline whitespace-nowrap px-0.5 text-ink no-underline touch:py-2"
                >
                  {c.code}
                </Link>
              </span>
            ))}
            .
          </li>
        )}
        {undated.length > 0 && (
          <li>
            No date yet for{' '}
            <span className="italic">
              {heaviest.map(nameOf).join(', ')}
              {moreUndated > 0 && ` and ${moreUndated} more`}
            </span>
            .{' '}
            <Link href="/tasks" className="hand-underline px-0.5 text-ink no-underline touch:py-2">
              Add {undated.length === 1 ? 'it' : 'them'} when you know
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
}
