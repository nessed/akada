'use client';

import { useRef, useState } from 'react';

/**
 * One thing to paste somewhere else, on a line of its own with a button.
 * The connector's address used to sit in the middle of a sentence, wrapped
 * over two lines, to be selected by hand on a phone.
 */
export default function CopyField({ label, value }: { label: string; value: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const textRef = useRef<HTMLSpanElement | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
      window.setTimeout(() => setState((s) => (s === 'copied' ? 'idle' : s)), 1600);
    } catch {
      // Select it, so a long press or Ctrl C finishes the job.
      setState('failed');
      const node = textRef.current;
      if (!node) return;
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  }

  return (
    <span className="mt-2 flex items-center gap-3 rounded-[10px] border border-line-strong bg-paper py-1.5 pl-3.5 pr-1.5">
      <span className="min-w-0 flex-1">
        <span className="eyebrow block !font-sans">{label}</span>
        <span ref={textRef} className="mt-0.5 block break-all font-sans text-[14px] leading-[1.4] text-ink">
          {value}
        </span>
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy the ${label.toLowerCase()}`}
        className="h-11 min-w-[72px] shrink-0 rounded-[8px] bg-bg-tint px-3 font-sans text-[13px] font-medium text-ink"
      >
        {state === 'copied' ? 'Copied' : state === 'failed' ? 'Selected' : 'Copy'}
      </button>
    </span>
  );
}
