'use client';

import { useState } from 'react';
import { retryPlannerReads, usePlannerFailed } from '@/lib/data-hooks';
import LoadingIndicator from './LoadingIndicator';

/**
 * What a screen shows while the planner is being read: the loading line, or,
 * when a read has failed, that it failed and a way to ask again. Never an
 * empty planner, which would look like the student's work was gone.
 */
export default function PageLoading({
  label,
  compact = false,
  className,
  children,
}: {
  label: string;
  compact?: boolean;
  className?: string;
  /** The faint shape of the page, drawn under the line while it loads. */
  children?: React.ReactNode;
}) {
  const failed = usePlannerFailed();
  const [trying, setTrying] = useState(false);

  if (failed && !trying) {
    return (
      <div role="alert" className="max-w-[420px]">
        <p className="m-0 font-serif text-[20px] text-ink-soft">Your planner did not load.</p>
        <p className="m-0 mt-2 font-serif text-[14px] italic leading-[1.55] text-muted">
          Akada could not reach the server. Your work is still saved there. Check your
          connection and try again.
        </p>
        <button
          type="button"
          onClick={() => {
            setTrying(true);
            void retryPlannerReads().finally(() => setTrying(false));
          }}
          className="mt-5 h-11 rounded-[10px] border border-line-strong bg-transparent px-4 text-[13px] font-medium text-ink"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <>
      <LoadingIndicator label={label} compact={compact} className={className} />
      {children}
    </>
  );
}
