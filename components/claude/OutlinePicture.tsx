import { isoDate } from '@/lib/utils';

/** A weekday some days into the term, as an outline would print it. */
function example(start: string, days: number): string {
  const day = new Date(`${start}T00:00:00`);
  day.setDate(day.getDate() + days);
  if (day.getDay() === 6) day.setDate(day.getDate() + 2);
  if (day.getDay() === 0) day.setDate(day.getDate() + 1);
  return day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/**
 * What letting Claude in is for, in one look: a message goes in, the list
 * fills up. Setup shows it with the reader's own first course and dates in
 * their own term, right where the choice is made. An example, and it says so.
 */
export default function OutlinePicture({
  code,
  color,
  start,
}: {
  code: string;
  color: string;
  /** The first day of the term, for dates that could be real ones. */
  start?: string;
}) {
  const from = start || isoDate();
  const rows = [
    { title: 'Assignment 1', detail: `${example(from, 18)} · 5%` },
    { title: 'Midterm', detail: `${example(from, 58)} · 25%` },
    { title: 'Read chapter 4', detail: '24 pages' },
  ];
  return (
    <figure className="m-0 rounded-[14px] border border-line bg-paper px-[18px] pb-2.5 pt-3.5">
      <p className="eyebrow m-0">You send Claude one message</p>
      <div className="ml-auto mt-2 w-fit max-w-full rounded-[14px_14px_4px_14px] bg-bg-tint px-3.5 py-2">
        <p className="m-0 flex items-center gap-2 text-[12px] text-ink-soft">
          <svg aria-hidden width="11" height="13" viewBox="0 0 12 14" fill="none" stroke="currentColor" strokeWidth="1.2" className="shrink-0">
            <path d="M1 1h6l4 4v8H1z" />
            <path d="M7 1v4h4" />
          </svg>
          <span className="min-w-0 truncate">{code} outline.pdf</span>
        </p>
        <p className="m-0 mt-0.5 text-[14px] text-ink">&ldquo;Put everything into Akada.&rdquo;</p>
      </div>
      <p className="eyebrow m-0 mt-2.5">Akada fills up</p>
      <ul className="m-0 mt-1 list-none p-0">
        {rows.map((row) => (
          <li key={row.title} className="flex items-center gap-2.5 border-t border-line-soft py-1.5 first:border-t-0">
            <span aria-hidden className="course-rule shrink-0" style={{ ['--c' as string]: color }} />
            <span className="min-w-0 flex-1 font-serif text-[15px] text-ink">{row.title}</span>
            <span className="shrink-0 font-mono text-[12px] tabular-nums text-ink-soft">{row.detail}</span>
          </li>
        ))}
      </ul>
      <figcaption className="mt-0.5 text-right font-hand text-[17px] leading-[1.1] text-muted">
        an example. your outline, your dates
      </figcaption>
    </figure>
  );
}
