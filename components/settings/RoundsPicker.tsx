'use client';

import { useState } from 'react';
import HandNote from '@/components/notebook/HandNote';
import { LONG_BREAK_LENGTHS, ROUND_COUNTS } from '@/lib/pomodoro';

const COUNT_WORDS: Record<number, string> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six' };

/** How the choice reads in a sentence. */
export function roundsLabel(rounds: number, longMinutes: number): string {
  if (rounds <= 0) return 'by hand';
  return `${COUNT_WORDS[rounds] ?? rounds} blocks, then ${longMinutes} minutes off`;
}

/**
 * Rounds, the pomodoro: whether the clock keeps the rhythm of blocks and
 * breaks, and how.
 *
 * Written as a line, the way `BreakLengthPicker` above it is, and opened the
 * same way. "Off" sits in the row of counts rather than as a separate
 * switch, because turning rounds off and choosing how many make a set are the
 * same decision. The other two lines only appear once there are rounds for
 * them to be about.
 */
export default function RoundsPicker({
  rounds,
  longMinutes,
  autoStart,
  onChange,
}: {
  rounds: number;
  longMinutes: number;
  autoStart: boolean;
  onChange: (patch: { roundsPerSet?: number; longBreakMinutes?: number; autoStartBlocks?: boolean }) => void;
}) {
  const [open, setOpen] = useState(false);
  const on = rounds > 0;

  const choice = (key: string | number, label: string, selected: boolean, go: () => void, aria?: string) => (
    <button
      key={key}
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={aria}
      onClick={go}
      className="flex-1 bg-transparent py-1.5 text-[13px] font-medium"
    >
      <span className={selected ? 'hl-swipe text-ink' : 'text-muted'}>{label}</span>
    </button>
  );

  return (
    <div className="px-[18px] py-3.5 [&+*]:border-t [&+*]:border-line-soft">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="flex w-full items-baseline gap-2 bg-transparent text-left"
      >
        <span className="flex-1 font-serif text-[15px] text-ink">
          Rounds <span className="hl-swipe text-ink">{roundsLabel(rounds, longMinutes)}</span>
        </span>
        <span className="eyebrow">{open ? 'Done' : 'Change'}</span>
      </button>

      {open && (
        <div className="animate-fade-in">
          <p className="eyebrow mt-3.5 mb-0">Blocks before the long break</p>
          <div className="mt-1.5 flex items-stretch gap-1" role="radiogroup" aria-label="Blocks before the long break">
            {ROUND_COUNTS.map((n) =>
              choice(n, n === 0 ? 'Off' : String(n), n === rounds, () => onChange({ roundsPerSet: n }), n === 0 ? 'Rounds off' : `${n} blocks`),
            )}
          </div>

          {on && (
            <>
              <p className="eyebrow mt-3.5 mb-0">The long break</p>
              <div className="mt-1.5 flex items-stretch gap-1" role="radiogroup" aria-label="The long break">
                {LONG_BREAK_LENGTHS.map((n) =>
                  choice(n, `${n}m`, n === longMinutes, () => onChange({ longBreakMinutes: n }), `${n} minute long break`),
                )}
              </div>

              <p className="eyebrow mt-3.5 mb-0">When a break is up</p>
              <div className="mt-1.5 flex items-stretch gap-1" role="radiogroup" aria-label="When a break is up">
                {choice('wait', 'The block waits', !autoStart, () => onChange({ autoStartBlocks: false }))}
                {choice('run', 'It starts itself', autoStart, () => onChange({ autoStartBlocks: true }))}
              </div>
            </>
          )}

          <p className="mt-2.5 mb-0 text-right">
            <HandNote size={16} rotate={-1.5} color="var(--muted)">
              {on ? 'a block is the length you start it at' : 'off, a block runs on till you take a break'}
            </HandNote>
          </p>
        </div>
      )}
    </div>
  );
}
