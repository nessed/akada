import {
  FIRST_MARK_SECONDS,
  MARKS_PER_PAGE,
  MARK_SECONDS,
  PAGES_BOUND_RUNGS,
} from "@/lib/progression";

/**
 * What a mark and a bound page are, in hours, and what binding gets you.
 *
 * The margin says "3 to bind the page" and nothing else, which reads as a
 * rule to a game nobody explained. This is the explanation, folded shut the
 * same way "what makes a week count" is, since it is read once and the
 * marks are read daily.
 */
export default function PagesExplainer({
  className = "",
}: {
  className?: string;
}) {
  const markMinutes = Math.round(MARK_SECONDS / 60);
  const firstMinutes = Math.round(FIRST_MARK_SECONDS / 60);
  const pageHours = Math.round((MARKS_PER_PAGE * MARK_SECONDS) / 3600);

  return (
    <details className={`group border-t border-line pt-3 ${className}`}>
      <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[12.5px] text-muted transition-colors hover:text-ink-soft [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden
          className="inline-block transition-transform group-open:rotate-90"
        >
          &rsaquo;
        </span>
        How pages work
      </summary>
      <div className="mt-2 flex flex-col gap-2 text-[12px] leading-[1.6] text-muted">
        <p className="m-0">
          You get one tally for every {markMinutes} minutes you study a course. The first tally on
          a new course takes {firstMinutes} minutes. Finishing a task for the course adds a few
          minutes.
        </p>
        <p className="m-0">
          {MARKS_PER_PAGE} tallies fill a page, about {pageHours} hours. Then a new page starts.
          Full pages stay, even if you stop studying the course for a while.
        </p>
        <p className="m-0">
          You get a Full pages stamp at {PAGES_BOUND_RUNGS.slice(0, -1).join(", ")} and{" "}
          {PAGES_BOUND_RUNGS.at(-1)} full pages.
        </p>
      </div>
    </details>
  );
}
