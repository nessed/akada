'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useDismiss } from '@/lib/use-dismiss';
import { addDays, isoDate } from '@/lib/utils';

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  compact?: boolean;
  allowClear?: boolean;
  /** What clearing the field means here. A task with no date is open ended;
      a term with no date is simply unset, so the word is passed in. */
  clearLabel?: string;
  className?: string;
}

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function parseIso(value: string): Date | null {
  if (!value) return null;
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? null : date;
}

function monthStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

/**
 * The month last picked from, for this visit. An outline typed in by hand is
 * a run of dates in the same few months, and opening every new one on today
 * meant paging forward again for each.
 */
let lastMonth: Date | null = null;

function rememberMonth(date: Date) {
  lastMonth = monthStart(date);
}

function formatDisplay(value: string): string {
  const date = parseIso(value);
  if (!date) return '';
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export default function DatePicker({
  value,
  onChange,
  placeholder = 'Pick date',
  compact = false,
  allowClear = true,
  clearLabel = 'Clear',
  className = '',
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const selectedDate = parseIso(value);
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => monthStart(selectedDate || new Date()));

  useEffect(() => {
    if (open) setViewMonth(monthStart(parseIso(value) || lastMonth || new Date()));
  }, [open, value]);

  // Up when there is no room below. Near the foot of a sheet the calendar ran
  // off the screen with one week showing.
  const panelRef = useRef<HTMLDivElement>(null);
  const [upward, setUpward] = useState(false);
  useLayoutEffect(() => {
    if (!open) return;
    const field = rootRef.current?.getBoundingClientRect();
    const height = panelRef.current?.offsetHeight ?? 0;
    if (!field) return;
    const below = window.innerHeight - field.bottom - 8;
    setUpward(below < height && field.top - 8 > below);
  }, [open]);

  // Escape closes the calendar and stops there. It used to reach the page as
  // well, which closed the form under it and lost what had been typed.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
    }
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open]);

  useDismiss(rootRef, open, setOpen);

  const days = useMemo(() => {
    const start = monthStart(viewMonth);
    const mondayOffset = (start.getDay() + 6) % 7;
    const cursor = new Date(start);
    cursor.setDate(start.getDate() - mondayOffset);

    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(cursor);
      date.setDate(cursor.getDate() + index);
      return date;
    });
  }, [viewMonth]);

  const todayIso = isoDate();
  const selectedIso = value;
  const tomorrowIso = addDays(todayIso, 1);

  function selectDate(next: string) {
    const picked = parseIso(next);
    if (picked) rememberMonth(picked);
    onChange(next);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-2 border border-line bg-bg-tint text-left text-ink-soft outline-none transition-colors hover:border-line-strong focus:border-primary ${
          compact
            ? 'rounded-md px-2.5 py-1.5 text-[11px]'
            : 'rounded-lg px-3 py-2.5 text-xs'
        }`}
      >
        <span className={value ? 'text-ink-soft' : 'text-muted-soft'}>
          {value ? formatDisplay(value) : placeholder}
        </span>
        <svg aria-hidden
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          className="shrink-0 text-muted"
        >
          <path
            d="M7 3v3M17 3v3M4 9h16M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div
          ref={panelRef}
          className={`absolute left-0 ${upward ? 'bottom-[calc(100%+8px)]' : 'top-[calc(100%+8px)]'} z-[100] w-[min(20rem,calc(100vw-2*var(--density-gutter)))] overflow-hidden rounded-[14px] border border-line bg-paper shadow-[0_18px_48px_rgba(26,25,21,0.16)] animate-slide-up`}
        >
          <div className="flex items-center justify-between border-b border-line bg-bg px-3.5 py-3">
            <button
              type="button"
              onClick={() => setViewMonth((date) => addMonths(date, -1))}
              aria-label="Previous month"
              className="flex h-8 w-8 touch:h-10 touch:w-10 items-center justify-center rounded-full text-ink-soft hover:bg-bg-tint"
            >
              <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none">
                <path
                  d="M15 18l-6-6 6-6"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <div className="text-center">
              <p className="m-0 font-serif text-[18px] font-medium tracking-[-0.01em]">
                {viewMonth.toLocaleDateString(undefined, {
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
              <p className="eyebrow mt-0.5 mb-0 text-muted">
                due date
              </p>
            </div>
            <button
              type="button"
              onClick={() => setViewMonth((date) => addMonths(date, 1))}
              aria-label="Next month"
              className="flex h-8 w-8 touch:h-10 touch:w-10 items-center justify-center rounded-full text-ink-soft hover:bg-bg-tint"
            >
              <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none">
                <path
                  d="M9 6l6 6-6 6"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>

          <div className="px-3.5 pb-3.5 pt-3">
            <div className="grid grid-cols-7 gap-1 pb-1.5">
              {WEEKDAYS.map((day, index) => (
                <span
                  key={`${day}-${index}`}
                  className="text-center text-[10px] font-semibold text-muted-soft"
                >
                  {day}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {days.map((date) => {
                const dayIso = isoDate(date);
                const inMonth = date.getMonth() === viewMonth.getMonth();
                const isToday = dayIso === todayIso;
                const isSelected = dayIso === selectedIso;
                return (
                  <button
                    key={dayIso}
                    type="button"
                    onClick={() => selectDate(dayIso)}
                    aria-label={date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}
                    className={`flex aspect-square items-center justify-center rounded-[9px] text-[12px] font-medium transition-colors ${
                      isSelected
                        ? 'bg-bg-tint text-ink ring-1 ring-line-strong'
                        : isToday
                          ? 'bg-bg-tint text-ink'
                          : inMonth
                            ? 'text-ink-soft hover:bg-bg-tint'
                            : 'text-muted-soft opacity-50 hover:bg-bg-tint'
                    }`}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex gap-1.5 border-t border-line pt-3">
              <button
                type="button"
                onClick={() => selectDate(todayIso)}
                className="hand-underline flex-1 bg-transparent py-1 font-serif text-[13px] text-ink-soft"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => selectDate(tomorrowIso)}
                className="hand-underline flex-1 bg-transparent py-1 font-serif text-[13px] text-ink-soft"
              >
                Tomorrow
              </button>
              {allowClear && (
                <button
                  type="button"
                  onClick={() => selectDate('')}
                  className="flex-1 bg-transparent py-1 font-serif text-[13px] italic text-muted"
                >
                  {clearLabel}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
