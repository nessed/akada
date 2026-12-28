'use client';

import { useSyncExternalStore } from 'react';
import { useClaudeSheet } from '@/components/claude/ClaudeSheet';
import { outlinePrompt } from '@/lib/claude-asks';
import type { Course, Task } from '@/lib/data';
import { useClaudeConnected } from '@/lib/use-claude-connected';

/**
 * The gaps in the planner, one line each: courses with no task in them, the
 * courses whose final has no date in the last month of the semester, and the
 * offer to connect Claude while it has never been connected.
 *
 * Today used to offer Claude only while there were no tasks at all, so typing
 * one deadline took the offer away for good, and a course with nothing in it
 * was never named anywhere. Each line can be hidden. What was hidden is kept
 * on the device, and a course added later is named again.
 */
export default function FillIn({
  courses,
  tasks,
  askFinals = [],
  onAddTask,
  onAddFinal,
}: {
  courses: Course[];
  tasks: Task[];
  /** Courses to ask for a final's date (`finalsToAsk`). Empty until the last month. */
  askFinals?: Course[];
  onAddTask: (courseId: string) => void;
  onAddFinal: (courseId: string) => void;
}) {
  const claude = useClaudeSheet();
  const connected = useClaudeConnected();
  const hidden = useHidden();

  const filled = new Set(tasks.map((t) => t.courseId));
  const empty = courses.filter((c) => !filled.has(c.id) && !hidden.includes(c.id));
  // Undefined is still being read; showing the line for that moment would
  // flash it at everybody who connected long ago.
  const offer = !connected && connected !== undefined && !hidden.includes(CLAUDE);
  const finals = askFinals.filter((c) => !hidden.includes(finalKey(c.id)));
  if (empty.length === 0 && finals.length === 0 && !offer) return null;

  const does = 'Claude reads your course outline and adds every deadline to Akada, with its date and weight.';
  const codes = empty.map((c) => c.code);

  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0 md:gap-2 text-[13.5px] leading-[1.5] text-ink-soft">
      {empty.length > 0 && (
        <li className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="basis-full sm:basis-auto">Nothing in for {list(codes)} yet.</span>
          <LineButton onClick={() => claude.ask({ does, prompt: outlinePrompt(codes) })}>Add with Claude</LineButton>
          <LineButton onClick={() => onAddTask(empty[0].id)}>Type it in</LineButton>
          <Hide label={`Hide the note about ${list(codes)}`} onClick={() => hide(empty.map((c) => c.id))} />
        </li>
      )}
      {finals.length > 0 && (
        <li className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="basis-full sm:basis-auto">
            {finals.length === 1 ? 'When is the final for' : 'When are the finals for'} {list(finals.map((c) => c.code))}?
          </span>
          <LineButton onClick={() => onAddFinal(finals[0].id)}>Add the date</LineButton>
          <Hide
            label={`Do not ask about the final for ${list(finals.map((c) => c.code))} again`}
            onClick={() => hide(finals.map((c) => finalKey(c.id)))}
          />
        </li>
      )}
      {offer && (
        <li className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="basis-full sm:basis-auto">Claude can read a course outline and add its deadlines for you.</span>
          <LineButton
            onClick={() => claude.ask({ does, prompt: outlinePrompt(courses.map((c) => c.code)) })}
          >
            Connect Claude
          </LineButton>
          <Hide label="Hide the note about Claude" onClick={() => hide([CLAUDE])} />
        </li>
      )}
    </ul>
  );
}

function LineButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="hand-underline bg-transparent px-0.5 text-ink touch:py-2">
      {children}
    </button>
  );
}

function Hide({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="bg-transparent px-0.5 text-[12px] text-muted transition-colors hover:text-ink touch:py-2"
    >
      Hide
    </button>
  );
}

function list(codes: string[]): string {
  if (codes.length < 2) return codes[0] ?? '';
  return `${codes.slice(0, -1).join(', ')} and ${codes[codes.length - 1]}`;
}

/* ── What was hidden, on this device ──────────────────────────────────── */

const KEY = 'akada.today.hidden.v1';
const CLAUDE = 'claude';
const finalKey = (courseId: string) => `final:${courseId}`;
const NONE: readonly string[] = [];
const listeners = new Set<() => void>();
let cache: { raw: string | null; keys: readonly string[] } = { raw: null, keys: NONE };

function read(): readonly string[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cache.keys;
  }
  if (raw === cache.raw) return cache.keys;
  let keys: readonly string[] = NONE;
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    if (Array.isArray(value)) keys = value.filter((k): k is string => typeof k === 'string');
  } catch {
    // A broken row hides nothing.
  }
  cache = { raw, keys };
  return keys;
}

function hide(keys: string[]): void {
  const next = [...new Set([...read(), ...keys])];
  const raw = JSON.stringify(next);
  try {
    window.localStorage.setItem(KEY, raw);
    cache = { raw, keys: next };
  } catch {
    cache = { raw: cache.raw, keys: next };
  }
  for (const fn of listeners) fn();
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  window.addEventListener('storage', fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', fn);
  };
}

function useHidden(): readonly string[] {
  return useSyncExternalStore(subscribe, read, () => NONE);
}
