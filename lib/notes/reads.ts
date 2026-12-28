import type { NoteRead } from '@/lib/data/types';

/** Reads kept per note. Enough for a median, not so many the row grows. */
export const MAX_READS = 30;
/** A read-through shorter than this was a scroll, not a read. */
export const MIN_READ_SECONDS = 60;
/**
 * Faster than this is skimming, or a jump to the end. Careful readers of
 * study material sit well under it, so a read past it is not kept.
 */
export const MAX_WORDS_PER_MINUTE = 600;
/**
 * Slower than this, the clock was running on something other than reading:
 * the note left open on a desk while the kettle boiled.
 */
export const MIN_WORDS_PER_MINUTE = 40;

const MAX_SECONDS = 6 * 3600;

function wordsPerMinute(read: NoteRead) {
  return read.words / (read.seconds / 60);
}

/** Whether a read is one worth keeping. */
export function isKeepableRead(read: NoteRead) {
  return (
    read.seconds >= MIN_READ_SECONDS &&
    read.seconds <= MAX_SECONDS &&
    read.words > 0 &&
    wordsPerMinute(read) <= MAX_WORDS_PER_MINUTE &&
    wordsPerMinute(read) >= MIN_WORDS_PER_MINUTE
  );
}

/* ── A read-through in progress ─────────────────────────────────────── */

/** How far down a run has to be seen passing, on its way to the end. */
export const CHECKPOINTS = [0.25, 0.5, 0.75] as const;
/** The least time a reader can have spent between one checkpoint and the next. */
export const CHECKPOINT_GAP_SECONDS = 10;
/** At or above the top of the note. */
export const AT_TOP = 0.03;
/** Read to the end. */
export const AT_END = 0.98;

/**
 * A read-through being timed. `seenSeconds` counts only the seconds the note
 * was actually in front of the reader (page visible, on the note, the sitting
 * in focus rather than on a break); `marks` is the seenSeconds at which each
 * checkpoint was first passed.
 */
export interface ReadRun {
  sessionId: string;
  seenSeconds: number;
  marks: (number | null)[];
}

export function startRun(sessionId: string): ReadRun {
  return { sessionId, seenSeconds: 0, marks: CHECKPOINTS.map(() => null) };
}

/**
 * The run after `seconds` more of reading at `progress` down the note.
 * Seconds that did not count (hidden page, a break, off the note) are simply
 * not passed in; the checkpoints are marked either way, since scrolling past
 * one while not counting still passes it.
 */
export function advanceRun(run: ReadRun, progress: number, seconds: number): ReadRun {
  const seenSeconds = run.seenSeconds + Math.max(0, seconds);
  const marks = run.marks.map((mark, i) => (mark == null && progress >= CHECKPOINTS[i] ? seenSeconds : mark));
  return { ...run, seenSeconds, marks };
}

/**
 * Whether a run that reached the end passed through the note on the way: each
 * checkpoint seen, in order, with time spent between them. A jump from the top
 * to the end, or a flick through in seconds, never was a read.
 */
export function passedThrough(run: ReadRun): boolean {
  const points = [0, ...run.marks, run.seenSeconds];
  if (run.marks.some((mark) => mark == null)) return false;
  for (let i = 1; i < points.length; i++) {
    if ((points[i] as number) - (points[i - 1] as number) < CHECKPOINT_GAP_SECONDS) return false;
  }
  return true;
}

/** The read a finished run is worth keeping as, or null. */
export function finishRun(run: ReadRun, words: number, at: string): NoteRead | null {
  if (!passedThrough(run)) return null;
  const read: NoteRead = { seconds: Math.round(run.seenSeconds), words, at };
  return isKeepableRead(read) ? read : null;
}

/** Whatever the database or the connector hands back, as reads the app trusts. */
export function cleanReads(value: unknown): NoteRead[] {
  if (!Array.isArray(value)) return [];
  const reads: NoteRead[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;
    const seconds = Math.round(Number(raw.seconds));
    const words = Math.round(Number(raw.words));
    const at = typeof raw.at === 'string' && !Number.isNaN(Date.parse(raw.at)) ? raw.at : '';
    if (!Number.isFinite(seconds) || !Number.isFinite(words) || !at) continue;
    const read = { seconds, words, at };
    if (isKeepableRead(read)) reads.push(read);
  }
  return reads.sort((a, b) => a.at.localeCompare(b.at)).slice(-MAX_READS);
}
