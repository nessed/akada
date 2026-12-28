'use client';

type Props = {
  label: string;
  detail?: string;
  compact?: boolean;
  className?: string;
};

/** A quiet, accessible progress cue for waits that have no percentage. */
export default function LoadingIndicator({
  label,
  detail,
  compact = false,
  className = '',
}: Props) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`${compact ? '' : 'text-center'} ${className}`}
    >
      <div>
        <p className={`m-0 font-serif italic text-muted ${compact ? 'text-[13px]' : 'text-[15px]'}`}>
          {label}
        </p>
        {detail && !compact && (
          <p className="mt-1 mb-0 text-[12px] leading-[1.5] text-muted-soft">{detail}</p>
        )}
      </div>
      <span className="sr-only">Please wait.</span>
    </div>
  );
}

export function ButtonSpinner() {
  return (
    <span
      aria-hidden
      className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}
