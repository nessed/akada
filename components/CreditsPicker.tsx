'use client';

const CREDITS = [0.5, 1, 2, 3, 4, 5, 6];

/**
 * How many credits a course carries, as one row of choices: the values the
 * catalog uses, and two above them. A course already holding another number
 * keeps it as an extra choice until a different one is picked.
 */
export default function CreditsPicker({
  value,
  onChange,
  label,
}: {
  value: number | null;
  onChange: (credits: number) => void;
  label: string;
}) {
  const choices =
    value !== null && !CREDITS.includes(value) ? [...CREDITS, value].sort((a, b) => a - b) : CREDITS;
  return (
    <div role="radiogroup" aria-label={label} className="flex h-[46px] items-stretch rounded-[10px] border border-line bg-paper">
      {choices.map((credits) => (
        <button
          key={credits}
          type="button"
          role="radio"
          aria-checked={value === credits}
          aria-label={`${credits} ${credits === 1 ? 'credit' : 'credits'}`}
          onClick={() => onChange(credits)}
          className="group/credit min-w-0 flex-1 bg-transparent p-1"
        >
          <span
            className={`tnum flex h-full items-center justify-center rounded-[7px] font-mono text-[13px] transition-colors ${
              value === credits ? 'bg-bg-tint font-medium text-ink' : 'text-muted group-hover/credit:text-ink'
            }`}
          >
            {credits}
          </span>
        </button>
      ))}
    </div>
  );
}
