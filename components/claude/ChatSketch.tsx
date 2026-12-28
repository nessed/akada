import AppShot from '@/components/public/AppShot';

/**
 * What handing Claude an outline looks like: the message, what Claude says
 * back, and the dates as Akada shows them. The chat is drawn, since it is
 * Claude's screen; the dates are Akada's own (scripts/landing-shots.mjs). It
 * is an example and says so.
 */
export default function ChatSketch() {
  return (
    <figure className="m-0 my-8 w-full max-w-[440px]">
      <div className="ml-auto w-fit max-w-[88%] rounded-[16px_16px_4px_16px] bg-bg-tint px-4 py-3">
        <p className="m-0 flex items-center gap-2 text-[13px] text-ink-soft">
          <svg aria-hidden width="12" height="14" viewBox="0 0 12 14" fill="none" stroke="currentColor" strokeWidth="1.2" className="shrink-0">
            <path d="M1 1h6l4 4v8H1z" />
            <path d="M7 1v4h4" />
          </svg>
          ECON 100 outline.pdf
        </p>
        <p className="m-0 mt-1.5 text-[15px] leading-[1.5] text-ink">
          Put everything from this outline into Akada.
        </p>
      </div>

      <p className="eyebrow m-0 mt-5">Claude</p>
      <p className="m-0 mt-1.5 text-[15px] leading-[1.6] text-ink">
        Done. I added 14 things to ECON 100: 6 quizzes, 4 assignments, 2 readings, the midterm
        and the final. Check the dates in Akada.
      </p>

      <p className="eyebrow m-0 mb-2 mt-6">Then, in Akada</p>
      <AppShot
        name="coming"
        width={880}
        height={573}
        alt="A list in Akada of what is due next. Thursday 11: MATH 101 Problem set 3, worth 4%. Friday 12: ECON 100 Quiz 2, in 3 days, worth 5%. Sunday 14: CS 100 Assignment 2, worth 8%."
      />
      <figcaption className="mt-2 text-[13px] text-muted">This is an example.</figcaption>
    </figure>
  );
}
