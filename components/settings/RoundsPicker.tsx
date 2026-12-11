'use client';

import { useState } from 'react';
import HandNote from '@/components/notebook/HandNote';
import { LONG_BREAK_LENGTHS, ROUND_COUNTS } from '@/lib/pomodoro';

const COUNT_WORDS: Record<number, string> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six' };

/** How the choice reads in a sentence. */
export function pomodoroLabel(on: boolean, rounds: number, longMinutes: number): string {
  if (!on) return 'off';
  return `on, ${COUNT_WORDS[rounds] ?? rounds} blocks then ${longMinutes} minutes off`;
}

/**
 * The pomodoro: on or off, and how its sets run.
 *
 * The switch is the first row, on its own, the same switch the timer's
 * header and the start popover carry. What a set looks like (how many
 * blocks, the long break, whether the next block waits) sits under it and
 * only once it is on, since none of it means anything otherwise.
 */
export default function RoundsPicker({
  on,
  rounds,
  longMinutes,
  autoStart,
  onChange,
}: {
  on: boolean;
  rounds: number;
  longMinutes: number;
  autoStart: boolean;
  onChange: (patch: {
    pomodoro?: boolean;
    roundsPerSet?: number;
    longBreakMinutes?: number;
    autoStartBlocks?: boolean;
  }) => void;
}) {
  const [open, setOpen] = useState(false);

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
          Pomodoro <span className="hl-swipe text-ink">{pomodoroLabel(on, rounds, longMinutes)}</span>
        </span>
        <span className="eyebrow">{open ? 'Done' : 'Change'}</span>
      </button>

      {open && (
        <div className="animate-fade-in">
          <div className="mt-3.5 flex items-stretch gap-1" role="radiogroup" aria-label="Pomodoro">
            {choice('off', 'Off', !on, () => onChange({ pomodoro: false }))}
            {choice('on', 'On', on, () => onChange({ pomodoro: true }))}
          </div>

          {on && (
            <>
              <p className="eyebrow mt-3.5 mb-0">Blocks before the long break</p>
              <div className="mt-1.5 flex items-stretch gap-1" role="radiogroup" aria-label="Blocks before the long break">
                {ROUND_COUNTS.map((n) =>
                  choice(n, String(n), n === rounds, () => onChange({ roundsPerSet: n }), `${n} blocks`),
                )}
              </div>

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
              {on ? 'also on the timer, and when you start one' : 'a block rolls into its break, and back'}
            </HandNote>
          </p>
        </div>
      )}
    </div>
  );
}
