'use client';

import { useEffect, useRef, useState } from 'react';
import type { Course, Task } from '@/lib/data';
import { formatHM, resolveTint } from '@/lib/utils';
import { clampSessionSeconds, isLoggableDuration } from '@/lib/session-safety';
import HandCheck from '@/components/notebook/HandCheck';
import SelectField from './SelectField';
import { ButtonSpinner } from './LoadingIndicator';
import { useLeaving } from './Leaving';
import { useEnterKey } from '@/lib/use-enter-key';

/**
 * The sheet that ends a session: the time, what it was for, one line about
 * it, Save. Every student goes through it after every session, so anything
 * else it might say belongs on another screen.
 */
interface Props {
  open: boolean;
  course: Course | null;
  /** The task the session was started on, when it was started on one. */
  task?: Task | null;
  /** The course's open tasks, for a session started on the course alone. */
  openTasks?: Task[];
  /**
   * Focus time. The headline figure, and the only one that gets logged. Zero
   * while the reader has still to choose it in `notice`: no figure is drawn
   * and Save waits.
   */
  durationSeconds: number;
  /** Rest taken during the session, said beside the time, never in it. */
  breakSeconds?: number;
  /**
   * Lines read off what happened while the clock ran (a quiz handed in, a
   * note read through), offered under the note to be taken with a tap.
   */
  suggestions?: string[];
  saving?: boolean;
  /** A question is open in front of this sheet, so Enter is not Save's. */
  asking?: boolean;
  errorMessage?: string;
  /**
   * Why the clock stopped by itself, and anything to decide about the
   * length. Under the heading, and nothing when neither applies.
   */
  notice?: React.ReactNode;
  onCancel: () => void;
  /**
   * `keep` is one thing from the sitting the reader wants to be asked about
   * later, or an empty string. It becomes a recall item for the course.
   * `taskId` is the task the session was for, or null.
   */
  onSave: (
    note: string,
    markTaskDone: boolean,
    keep: string,
    taskId: string | null,
  ) => void;
}

export default function SessionLogModal({
  open,
  course,
  task = null,
  openTasks = [],
  durationSeconds,
  breakSeconds = 0,
  suggestions = [],
  saving = false,
  asking = false,
  errorMessage = '',
  notice = null,
  onCancel,
  onSave,
}: Props) {
  const [note, setNote] = useState('');
  const [keep, setKeep] = useState('');
  const [taken, setTaken] = useState<string[]>([]);
  const [picked, setPicked] = useState('');
  const [markDone, setMarkDone] = useState(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setNote('');
      setKeep('');
      setTaken([]);
      setPicked('');
      // Never pre-ticked. Finishing a block is not the same as finishing the
      // chapter, and a box that arrives ticked gets confirmed without being
      // read.
      setMarkDone(false);
    }
  }, [open]);

  // Opening a sheet without moving focus into it leaves a keyboard or screen
  // reader user still standing on the page behind, with no way to know a
  // question was asked.
  useEffect(() => {
    if (!open) return;
    sheetRef.current?.focus();
  }, [open]);

  const [shown, leaving] = useLeaving(open);
  // The task it was started on, or the one picked here.
  const forTask = task ?? openTasks.find((item) => item.id === picked) ?? null;
  const save = () =>
    onSave([note.trim(), ...taken].filter(Boolean).join('\n'), markDone, keep, forTask?.id ?? null);
  const canSaveNow = open && isLoggableDuration(durationSeconds) && !saving && !asking;
  useEnterKey(canSaveNow, save);

  if (!shown || !course) return null;
  const canSave = isLoggableDuration(durationSeconds) && !saving;
  const safeSeconds = clampSessionSeconds(durationSeconds);
  // Big mono digits, same `00:48:23` shape as the timer ring so the user sees
  // the same number style they were watching mid-session.
  // A recovered session can run to the 18h ceiling, and the old readout was
  // total minutes, so that arrived as "1080:00". Hours get their own place
  // once there are any, the way the ring shows them.
  const hoursPart = Math.floor(safeSeconds / 3600);
  const minutesPart = String(
    hoursPart > 0 ? Math.floor((safeSeconds % 3600) / 60) : Math.floor(safeSeconds / 60),
  ).padStart(2, '0');
  const secondsPart = String(safeSeconds % 60).padStart(2, '0');
  const rest = clampSessionSeconds(breakSeconds);

  return (
    <div className={`sheet-lift fixed inset-0 z-[80] flex items-end ${leaving ? 'sheet-leaving' : 'animate-fade-in'}`}>
      {/* The scrim was a real <button> with an aria-label and no onClick: a
          focus stop that announced itself and then did nothing. Dismissing
          here discards a session, which is not something a stray tap on the
          backdrop should decide, so it is a surface now, not a control. */}
      <div aria-hidden className="absolute inset-0 scrim backdrop-blur-sm" />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-log-heading"
        tabIndex={-1}
        className="relative max-h-[calc(100vh-12px)] supports-[height:100dvh]:max-h-[calc(100dvh-12px)] w-full overflow-y-auto overscroll-contain md:mx-auto md:max-w-xl bg-bg rounded-t-3xl px-6 pt-3.5 animate-slide-up outline-none"
      >
        <div className="w-9 h-1 rounded-full bg-line-strong mx-auto mb-[18px]" />

        <div className="flex items-center gap-2">
          <span
            className="w-2 h-2 rounded-full"
            style={{ background: course.color }}
          />
          <p
            className="eyebrow m-0 !text-ink-soft"
          >
            {course.code} · {course.name}
          </p>
        </div>
        <h3
          id="session-log-heading"
          className="mt-2 mb-0 font-serif font-medium text-[26px] text-ink tracking-[-0.015em]"
        >
          Save this session?
        </h3>
        {notice && (
          <div className="mt-1.5 text-[13.5px] leading-[1.5] text-ink-soft">{notice}</div>
        )}

        {safeSeconds > 0 && (
          <div className="mt-3.5 flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
            <span className="font-mono font-semibold tabular-nums text-[52px] leading-[0.95] tracking-[-0.03em] text-ink">
              {hoursPart > 0 && `${hoursPart}:`}
              {minutesPart}
              <span className="text-muted">:{secondsPart}</span>
            </span>
            <span className="text-[13px] text-muted">
              studied{rest >= 60 && ` · ${formatHM(rest)} on breaks`}
            </span>
          </div>
        )}

        {/* A session started on the course alone can still say which task it
            was. Never asked for: most are saved without it. */}
        {!task && openTasks.length > 0 && (
          <SelectField
            className="mt-4"
            value={picked}
            options={[
              ...(picked ? [{ value: '', label: 'No task' }] : []),
              ...openTasks.map((item) => ({ value: item.id, label: item.title })),
            ]}
            onChange={(id) => {
              setPicked(id);
              setMarkDone(false);
            }}
            placeholder="Which task was it? (optional)"
            ariaLabel="Which task was it? Optional"
          />
        )}

        {forTask && (
          <button
            type="button"
            onClick={() => setMarkDone((v) => !v)}
            role="switch"
            aria-checked={markDone}
            className="mt-3 flex w-full items-center gap-3 rounded-[10px] border border-line bg-transparent px-3 py-2.5 text-left transition-colors hover:bg-paper-2"
          >
            <span
              aria-hidden
              className="scribble-box grid h-[21px] w-[21px] shrink-0 place-items-center"
              style={{ borderColor: markDone ? 'var(--ink)' : 'var(--line-strong)' }}
            >
              {markDone && <HandCheck size={14} color="var(--ink)" strokeWidth={1.7} />}
            </span>
            <span className="min-w-0">
              <span className="block text-[14px] text-ink">Mark the task done</span>
              {/* Picked just above, its name is already on the sheet. */}
              {task && (
                <span className="mt-0.5 block truncate text-[12px] text-muted">{forTask.title}</span>
              )}
            </span>
          </button>
        )}

        <div className="mt-4">
          <label htmlFor="session-log-note" className="eyebrow m-0 mb-1 block">
            What did you do?
          </label>
          <input
            id="session-log-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional"
            autoComplete="off"
            className="hand-underline min-h-[44px] w-full bg-transparent font-serif text-[16px] leading-[1.5] text-ink outline-none placeholder:text-muted"
          />
        </div>

        {/* What the record already knows this session held, offered as lines
            to take rather than typed out. A line taken is saved under the
            note, on its own line. */}
        {suggestions.length > 0 && (
          <ul aria-label="From this session" className="m-0 mt-1 list-none p-0">
            {suggestions.map((line) => {
              const on = taken.includes(line);
              return (
                <li key={line}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setTaken((current) => (on ? current.filter((row) => row !== line) : [...current, line]))
                    }
                    className="flex min-h-[36px] items-center gap-1.5 bg-transparent px-0.5 text-left text-[13px] leading-[1.4] touch:min-h-[44px]"
                  >
                    <span aria-hidden className="w-3 shrink-0 text-muted">{on ? '✓' : '+'}</span>
                    <span
                      className={on ? 'hl-swipe text-ink' : 'text-ink-soft'}
                      style={
                        on
                          ? ({ '--hl': resolveTint(course.color, course.tint) } as React.CSSProperties)
                          : undefined
                      }
                    >
                      {line}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

          {/* One thing from the sitting to be asked about later. The end of a
              sitting is the one moment the reader knows exactly what was in it,
              and writing it as something to be asked is itself a small recall.
              A line to write on, like the break's own question, rather than a
              second box: most sittings leave it empty and that is fine. */}
          <div className="mt-4">
            <label htmlFor="session-log-keep" className="eyebrow m-0 mb-1.5 block">
              Ask me later
            </label>
            <input
              id="session-log-keep"
              type="text"
              value={keep}
              onChange={(e) => setKeep(e.target.value)}
              maxLength={300}
              placeholder="Something you want to remember"
              className="hand-underline w-full bg-transparent font-serif text-[14px] leading-[1.5] text-ink outline-none placeholder:text-muted"
            />
          </div>

        {errorMessage && (
          <p role="alert" className="mt-3 mb-0 text-[12px] leading-[1.45] text-priority">
            {errorMessage}
          </p>
        )}

        {/* Pinned to the foot of the sheet, so Save is in reach with the
            keyboard up or a long question above it. */}
        <div className="sticky bottom-0 z-10 -mx-6 mt-2 flex gap-2.5 bg-bg px-6 pt-3 pb-[calc(1.75rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={saving ? undefined : onCancel}
            disabled={saving}
            aria-label="Discard pending session log"
            className="flex-1 min-h-[50px] py-3.5 rounded-[10px] bg-transparent border border-line-strong text-muted text-sm font-medium"
          >
            Discard
          </button>
          <button
            type="button"
            disabled={!canSave}
            onClick={save}
            className="flex-1 min-h-[50px] py-3.5 rounded-[10px] bg-primary text-primary-contrast text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-35"
          >
            <HandCheck size={14} color="currentColor" />
            {saving ? (
              <span className="flex items-center justify-center gap-2"><ButtonSpinner />Saving…</span>
            ) : (
              <>
                Save
                <span aria-hidden="true" className="key-hint text-[12px] opacity-60">↵</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
