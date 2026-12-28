'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  MAX_BREAK_SECONDS,
  MAX_SESSION_SECONDS,
  SHORT_LOG_SECONDS,
  clampBreakSeconds,
  clampSessionSeconds,
  isForgottenLog,
  sanitizeSegments,
  totalBreakSeconds,
} from './session-safety';
import type { SessionSegment } from './data';
import { plannerDate, readPreferences, updatePreferences } from './preferences';
import { cancelChime, flushChime, primeChime, scheduleChime, type ChimeKind } from './chime';
import {
  DEFAULT_SHORT_SECONDS,
  advanceCycle,
  breakAfter,
  readRound,
  roundsDone,
  sanitizeCycle,
  upcomingChimes,
  type CycleEvent,
  type TimerCycle,
} from './pomodoro';
import { playSound } from './sounds';
import { logSessionFollowed } from './progression/log';
import { idleTripped, quietPoint, type LoggedLength } from './timer-idle';
import { announceEnded, endedMessage } from './timer-ended';
import { isoDate } from './utils';

interface TimerState {
  courseId: string;
  taskId: string | null;
  startedAt: number; // ms epoch when current run segment started
  startedDate: string;
  accumulatedMs: number; // ms accumulated across previous paused segments
  isPaused: boolean;
  /** The heartbeat: the page was open. Says nothing about anybody being at it. */
  lastSeenAt: number;
  /**
   * The last sign of a person: a pointer, a key, a scroll, a touch, the page
   * coming back into view, or any timer action. What the idle rule reads (see
   * lib/timer-idle.ts), kept apart from the heartbeat for exactly that reason.
   */
  lastInputAt: number;
  /**
   * Block mode's target, in seconds, or null for an untimed session. The
   * timer counts the same either way; the target is what the screen counts
   * down from and what the fan is sized to fill.
   */
  targetSeconds: number | null;
  /**
   * Stable for the life of one sitting. The study fan is seeded off it, so a
   * session that is paused, reloaded or restored keeps the shape it grew.
   */
  sessionId: string;
  /**
   * Which kind of stretch the clock is measuring. A sitting alternates: a
   * block of focus, the break after it, the next block. `startedAt`,
   * `accumulatedMs` and `isPaused` all describe the *current stretch* only;
   * everything finished is in `segments`.
   *
   * A break is not a pause and the two are deliberately separate. Pause means
   * "I have stepped away, count nothing"; break means "I am resting on
   * purpose, count it as rest". Folding one into the other would make the
   * record unreadable, which is the whole reason for keeping it.
   *
   * What a reader can do is say so afterwards: Break pressed on a held block
   * starts the break where the hold began (see `breakStartsAt`), because
   * the person who paused and walked off was resting the whole time.
   */
  phase: 'focus' | 'break';
  /**
   * When the clock was last held, or null while it runs. A block set out
   * after a break and not yet started is held from the moment it was set
   * out. Read for the pause's own length, for a break taken from a pause,
   * and for the ceiling on how long a sitting can sit held.
   */
  pausedAt: number | null;
  /**
   * How long this sitting's breaks run, in seconds, or null for a sitting
   * that does not take them and simply runs past its block target the way it
   * always did. Seeded from the reader's preference when the session starts.
   */
  breakSeconds: number | null;
  /**
   * Rounds, the pomodoro (lib/pomodoro.ts), or null for a sitting whose
   * blocks run on into overrun and whose breaks are taken by hand. Read from
   * the reader's preference once, at the start, like the break length. While
   * it is set `breakSeconds` is the break in progress or, in a block, the
   * next ordinary one; the long one's length lives here.
   */
  cycle: TimerCycle | null;
  /**
   * An untimed session the pomodoro was switched on in. It took the pomodoro's
   * 25 minutes as its block length, and keeps the open screen it was on
   * rather than jumping to the block frame under the reader.
   */
  openScreen?: boolean;
  /** When the whole sitting began. Only the "since 14:20" line reads it. */
  sittingStartedAt: number;
  /** When the current stretch began, pauses included. */
  stretchStartedAt: number;
  /** Stretches already finished, oldest first. */
  segments: SessionSegment[];
  /**
   * How many times the sitting has been taken over from another device.
   * Zero for one started here; the device holding the highest is the one
   * holding the sitting (see `handoffVerdict` in lib/live-sitting.ts).
   */
  epoch: number;
}

interface PendingTimerLog {
  courseId: string;
  taskId: string | null;
  date: string;
  /** Focus only. Rest is reported beside it, never folded into it. */
  durationSeconds: number;
  breakSeconds: number;
  segments: SessionSegment[];
  /**
   * Why the sitting was closed for the reader rather than by them: `idle`
   * held after no input (see lib/timer-idle.ts), `away` recovered after the
   * page went unseen, `break` a break past its ceiling, `max` the 18h limit,
   * `pause` held past MAX_PAUSE_MS. The last is the one reason that casts no
   * doubt on the hours, since a held clock counted nothing; it explains the
   * sheet and is not written to the session.
   */
  recoveryReason?: 'idle' | 'away' | 'max' | 'break' | 'pause';
  /**
   * The same sitting cut at the moment it went quiet, when that was a while
   * before it stopped: the other length the log sheet can save it at. Which
   * one it opens on is `lengthToLog` in lib/timer-idle.ts.
   */
  quiet?: {
    at: number;
    durationSeconds: number;
    breakSeconds: number;
    segments: SessionSegment[];
  };
  /** Which of the two the reader chose, kept here so it outlives the sheet and the tab. */
  length?: LoggedLength;
  /** The sitting's id, so the database keeps one session for it however many sheets save it. */
  sittingId?: string;
}

/** A sitting running on another device, in the shape `adopt` takes it. */
export type AdoptableSitting = TimerState;

interface TimerContextValue {
  /**
   * False until the provider has read localStorage. Effects in a child run
   * before effects in its provider, so a screen that mounts alongside a
   * running timer sees `active: null` on its first pass. /timer read that as
   * "no session" and bounced to the dashboard, which is precisely what a
   * reload mid-session used to do.
   */
  hydrated: boolean;
  active: TimerState | null;
  pendingLog: PendingTimerLog | null;
  /**
   * The current stretch, which is what the clock face shows: time into this
   * block, or time into this break. For the sitting's running totals, which
   * is what the dock and the log sheet want, use `focusSeconds`.
   */
  elapsedSeconds: number;
  /** Focus across the whole sitting, breaks excluded. What gets logged. */
  focusSeconds: number;
  /** Rest across the whole sitting. */
  breakSeconds: number;
  onBreak: boolean;
  /** How long this sitting's breaks run, or null when it takes none. */
  breakTarget: number | null;
  start: (courseId: string, taskId?: string | null, targetSeconds?: number | null) => void;
  /** Push the running stretch's target out, the timer's "+5 min". */
  extend: (seconds: number) => void;
  /** End the block here and rest. Defaults to the sitting's break length. */
  startBreak: (seconds?: number) => void;
  /** End the break and set out the next block, held until it is started. */
  endBreak: () => void;
  /** Re-arm the break length mid-sitting. Null means stop taking them. */
  setBreakLength: (seconds: number | null) => void;
  /**
   * The pomodoro switch. Remembered for the next sitting, and applied to
   * this one if it has a length to keep rounds against.
   */
  setPomodoro: (on: boolean) => void;
  /**
   * Write what the block that just ended covered, onto that block.
   *
   * Only means anything on a break, which is the point: the question is
   * asked while the answer is still there, rather than at the end of the
   * sitting when the first block was two hours and two breaks ago.
   */
  noteLastBlock: (note: string) => void;
  /** What has been written about the block the current break follows. */
  lastBlockNote: string;
  pause: () => void;
  resume: () => void;
  cancel: () => void;
  /**
   * Throw away the block in progress and run it again from zero, keeping
   * every block and break before it. Only means anything in a block that
   * follows a break; before the first one it is the same as starting over.
   */
  restartBlock: () => void;
  clearPendingLog: () => void;
  /** Which length of a sitting that went quiet to log. */
  chooseLength: (length: LoggedLength) => void;
  clearTimerState: () => void;
  stop: () => PendingTimerLog | null;
  /**
   * Take over a sitting running on another device, carrying on from where it
   * is. Refused, false, while this device has a sitting of its own on the
   * clock or on the log sheet.
   */
  adopt: (sitting: AdoptableSitting) => boolean;
  /** Let go of the sitting because another device took it over. Nothing is logged here. */
  handOff: (label: string) => void;
}

/** The fields that move every second while a sitting runs. */
type TimerClock = Pick<TimerContextValue, 'elapsedSeconds' | 'focusSeconds' | 'breakSeconds'>;
/** Everything else, which holds still between the sitting's real changes. */
type TimerStateValue = Omit<TimerContextValue, keyof TimerClock>;

/* Two contexts rather than one, so a consumer that only needs to know
   whether a sitting is running, or to start one, is not re-rendered every
   second with the clock. useTimer() still reads both. */
const TimerStateContext = createContext<TimerStateValue | null>(null);
const TimerClockContext = createContext<TimerClock | null>(null);

const STORAGE_KEY = 'lums.activeTimer';
const PENDING_STORAGE_KEY = 'lums.pendingTimerLog';
const NOTIFICATION_PROMPT_KEY = 'lums.timerNotificationPrompted';
const PENDING_NOTIFICATION_KEY = 'lums.pendingTimerLogNotification';
const MAX_TIMER_MS = MAX_SESSION_SECONDS * 1000;
const RUNNING_CHECKPOINT_MS = 10 * 1000;
const STALE_RUNNING_MS = 4 * 60 * 60 * 1000;
/** The pomodoro's block, for a session that had none when it was switched on. */
const POMODORO_SECONDS = 25 * 60;
/** What "take a break" means when the reader has breaks switched off. */
const DEFAULT_BREAK_SECONDS = 5 * 60;
/**
 * How long a sitting can sit held before it is closed where the hold began.
 * A pause had no ceiling at all, so a clock paused before dinner was still on
 * the dock the next afternoon and, resumed then, logged into yesterday. Long
 * enough for a lecture between two halves of a chapter; past it, the second
 * half is a new session. Closing it costs nothing, because a held clock
 * counted nothing.
 */
export const MAX_PAUSE_MS = 2 * 60 * 60 * 1000;
/**
 * A break taken from a pause starts where the pause did, unless that would
 * leave it less than this before its own ceiling. A forty-four minute pause
 * filed as a break would be closed out a minute later as one that overran.
 */
const BACKDATE_HEADROOM_MS = 5 * 60 * 1000;
/**
 * How far past a whole second the tick lands. A tick that fired at an
 * arbitrary phase showed each second up to half a second late, and after a
 * resume a digit could sit for a second and a half or flick past in half.
 * Landing just after the boundary is what makes the face change on the beat.
 */
const TICK_SLACK_MS = 15;

/* localStorage is not always there to be written to: Safari's private mode
   throws on setItem, a blocked-cookies setting throws on the property access
   itself, and a full origin throws QuotaExceededError. Every one of those
   used to surface as an exception thrown out of a click handler or an
   interval, which is to say as a blank screen mid-session. The timer degrades
   to memory-only instead. */
function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Memory-only for this session; the timer still runs.
  }
}

function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // As above.
  }
}

let storageProbe: boolean | null = null;

/** Whether this browser will actually hold on to what we write. */
function hasWorkingStorage(): boolean {
  if (typeof window === 'undefined') return false;
  if (storageProbe !== null) return storageProbe;
  try {
    window.localStorage.setItem('lums.storageProbe', '1');
    window.localStorage.removeItem('lums.storageProbe');
    storageProbe = true;
  } catch {
    storageProbe = false;
  }
  return storageProbe;
}

function formatNotificationDuration(seconds: number): string {
  const safeSeconds = clampSessionSeconds(seconds);
  if (safeSeconds < 60) return `${safeSeconds}s`;
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  if (hours <= 0) return `${minutes}m`;
  return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
}

function pendingLogSignature(log: PendingTimerLog): string {
  return [
    log.courseId,
    log.taskId ?? '',
    log.date,
    log.durationSeconds,
    log.breakSeconds,
    log.recoveryReason ?? '',
  ].join('|');
}

function maybeRequestTimerNotificationPermission(): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  try {
    if (window.Notification.permission !== 'default') return;
    if (readStorage(NOTIFICATION_PROMPT_KEY) === 'true') return;

    writeStorage(NOTIFICATION_PROMPT_KEY, 'true');
    // Older Safari hands back undefined and takes a callback instead of
    // returning a promise, so `.catch` on the result is not a given.
    const request = window.Notification.requestPermission();
    if (request && typeof request.catch === 'function') {
      request.catch(() => {
        // Permission is optional; the in-app sheet still works without it.
      });
    }
  } catch {
    // A browser that refuses the request outright must not take the start of
    // a study session down with it.
  }
}

function notifyPendingLog(log: PendingTimerLog | null): void {
  if (
    typeof window === 'undefined' ||
    !log ||
    !document.hidden ||
    !('Notification' in window) ||
    window.Notification.permission !== 'granted'
  ) {
    return;
  }

  const signature = pendingLogSignature(log);
  if (readStorage(PENDING_NOTIFICATION_KEY) === signature) return;
  writeStorage(PENDING_NOTIFICATION_KEY, signature);

  try {
    const notification = new window.Notification('Study session ready to log', {
      body: `${formatNotificationDuration(log.durationSeconds)} is waiting in Akada.`,
      icon: '/icon.svg',
      tag: 'akada-pending-session-log',
    });

    notification.onclick = () => {
      window.focus();
      window.location.href = '/timer';
      notification.close();
    };
  } catch {
    // Some browsers only allow notifications from a service worker. Losing
    // the nudge is fine; losing the session log would not be.
  }
}

/**
 * The only thing that reaches a phone lying face down.
 *
 * The chime is scheduled on the audio clock and survives a backgrounded tab,
 * but not a locked screen, because iOS suspends the audio context along with
 * it. This is the fallback, and it is deliberately not a second alarm: it
 * says what happened and goes quiet.
 */
function notifyBreakOver(body = 'Akada is holding the next block.'): void {
  if (
    typeof window === 'undefined' ||
    !document.hidden ||
    !('Notification' in window) ||
    window.Notification.permission !== 'granted'
  ) {
    return;
  }

  try {
    const notification = new window.Notification("Break\u2019s up", {
      body,
      icon: '/icon.svg',
      tag: 'akada-break-over',
    });

    notification.onclick = () => {
      window.focus();
      window.location.href = '/timer';
      notification.close();
    };
  } catch {
    // Some browsers only allow notifications from a service worker. Losing
    // the nudge is survivable; the chime and the screen both still say so.
  }
}

/**
 * A round's block ran out and its break has started on its own, said to a
 * phone that is face down. Same rules as the break's: quiet, once, and only
 * when nobody is looking at the page.
 */
function notifyRoundDone(state: TimerState): void {
  if (
    typeof window === 'undefined' ||
    !document.hidden ||
    !('Notification' in window) ||
    window.Notification.permission !== 'granted' ||
    !state.cycle
  ) {
    return;
  }
  const reading = readRound(state.cycle, 'break', state.segments);
  const minutes = Math.round((state.breakSeconds ?? 0) / 60);
  try {
    const notification = new window.Notification(`Round ${reading.round} of ${reading.of} done`, {
      body: reading.long ? `${minutes} minutes off. The long break.` : `${minutes} minutes off.`,
      icon: '/icon.svg',
      tag: 'akada-round-done',
    });
    notification.onclick = () => {
      window.focus();
      window.location.href = '/timer';
      notification.close();
    };
  } catch {
    // As for the break's notice: losing it is survivable.
  }
}

/**
 * The notes on the audio clock that a sitting with rounds arranged, by when
 * they are due. A block's start arranges both its end and its break's end,
 * and the tick, a reload and a return to the page all look again at what is
 * ahead; this is what stops each look from striking the same glass twice.
 */
const armedNotes = new Set<string>();

/** Every arranged note dropped, and the record of them with it. */
function cancelNotes(): void {
  cancelChime();
  armedNotes.clear();
}

/** Arrange `kind` for the wall-clock moment `at`, once. */
function noteAt(kind: ChimeKind, at: number, now = Date.now()): void {
  const key = `${kind}@${Math.round(at / 1000)}`;
  if (armedNotes.has(key)) return;
  const delay = (at - now) / 1000;
  if (delay < 0) return;
  armedNotes.add(key);
  scheduleChime(kind, delay);
}

/** Arrange whatever the rhythm has ahead of a sitting with rounds. Never cancels. */
function armCycle(state: TimerState, now = Date.now()): void {
  if (!state.cycle || !soundOn()) return;
  for (const note of upcomingChimes(state, now)) noteAt(note.kind, note.at, now);
}

/** Drop what was arranged and arrange it again, after the reader changed the clock. */
function rearmCycle(state: TimerState): void {
  cancelNotes();
  armCycle(state);
}

/** Said when the rhythm moved on its own and nobody was looking. */
function noticeCycle(events: CycleEvent[], state: TimerState): void {
  const last = events[events.length - 1];
  if (!last) return;
  if (last === 'break') notifyRoundDone(state);
  else notifyBreakOver(state.isPaused ? 'Akada is holding the next block.' : 'The next block has started.');
}

/** Write a sitting the rhythm moved on, unless another tab has since ended it. */
function saveIfSameSitting(state: TimerState): void {
  if (typeof window === 'undefined') return;
  try {
    const current = sanitizeActive(JSON.parse(readStorage(STORAGE_KEY) || 'null'));
    if (current && current.sessionId === state.sessionId) saveActive(state);
  } catch {
    // Memory-only; the timer still runs.
  }
}

function isoDateFromMs(value: number): string {
  return isoDate(new Date(Number.isFinite(value) ? value : Date.now()));
}

function sanitizeActive(value: unknown): TimerState | null {
  if (!value || typeof value !== 'object') return null;
  const state = value as Partial<TimerState>;
  if (typeof state.courseId !== 'string' || state.courseId.trim() === '') return null;
  const taskId = typeof state.taskId === 'string' ? state.taskId : null;
  const startedAt = Number(state.startedAt);
  const accumulatedMs = Number(state.accumulatedMs);
  const lastSeenAt = Number(state.lastSeenAt);
  if (!Number.isFinite(startedAt) || !Number.isFinite(accumulatedMs)) return null;

  return {
    courseId: state.courseId,
    taskId,
    startedAt,
    startedDate:
      typeof state.startedDate === 'string' && state.startedDate.trim()
        ? state.startedDate
        : isoDateFromMs(startedAt),
    accumulatedMs: Math.min(MAX_TIMER_MS, Math.max(0, accumulatedMs)),
    isPaused: Boolean(state.isPaused),
    lastSeenAt: Number.isFinite(lastSeenAt) ? lastSeenAt : startedAt,
    // A state written before input was tracked reads its heartbeat as the
    // last input, which is what the rule used to assume anyway.
    lastInputAt: Number.isFinite(Number(state.lastInputAt))
      ? Number(state.lastInputAt)
      : Number.isFinite(lastSeenAt)
        ? lastSeenAt
        : startedAt,
    targetSeconds: sanitizeTarget(state.targetSeconds),
    // A state written before blocks existed has no id. Deriving one from the
    // start time keeps it stable across reloads, which is all the fan needs.
    sessionId:
      typeof state.sessionId === 'string' && state.sessionId.trim()
        ? state.sessionId
        : `s${startedAt}`,
    // A state written before continuous mode has none of what follows, and
    // reads back as a single unbroken focus stretch, which is exactly what it
    // was. Nothing in storage changes meaning under an upgrade.
    phase: state.phase === 'break' ? 'break' : 'focus',
    breakSeconds: sanitizeBreak(state.breakSeconds),
    sittingStartedAt: Number.isFinite(Number(state.sittingStartedAt))
      ? Number(state.sittingStartedAt)
      : startedAt - Math.max(0, accumulatedMs),
    stretchStartedAt: Number.isFinite(Number(state.stretchStartedAt))
      ? Number(state.stretchStartedAt)
      : startedAt - Math.max(0, accumulatedMs),
    segments: sanitizeSegments(state.segments),
    // A sitting from before rounds existed takes none.
    cycle: sanitizeCycle(state.cycle),
    ...(state.openScreen === true ? { openScreen: true } : {}),
    // Every sitting from before devices could hand one over was started here.
    epoch: Number.isFinite(Number(state.epoch)) && Number(state.epoch) > 0 ? Math.floor(Number(state.epoch)) : 0,
    // A clock held before this was tracked reads its heartbeat as the moment
    // it was held. Close enough for every reader of it: the ceiling, the
    // "paused 12m" line, a break taken from it.
    pausedAt: !state.isPaused
      ? null
      : typeof state.pausedAt === 'number' && Number.isFinite(state.pausedAt)
        ? state.pausedAt
        : Number.isFinite(lastSeenAt)
          ? lastSeenAt
          : startedAt,
  };
}

/**
 * Where a break taken at `now` begins.
 *
 * Normally now. From a held block, where the hold began: the reader paused,
 * walked off, came back and pressed Break, and the time in between was rest
 * that the record otherwise kept as nothing at all. A block set out after a
 * break and never started is not a pause anybody took, so that starts now,
 * and so does a hold too long to be a break that could still run on.
 */
export function breakStartsAt(
  state: Pick<TimerState, 'phase' | 'isPaused' | 'pausedAt' | 'accumulatedMs'>,
  now: number,
): number {
  if (state.phase !== 'focus' || !state.isPaused || state.pausedAt == null) return now;
  if (state.accumulatedMs <= 0) return now;
  const held = now - state.pausedAt;
  if (held < 1000 || held > MAX_BREAK_SECONDS * 1000 - BACKDATE_HEADROOM_MS) return now;
  return state.pausedAt;
}

/** Whether the clock has been held past MAX_PAUSE_MS at `now`. */
function pauseOverrun(state: TimerState, now: number): boolean {
  return state.isPaused && state.pausedAt != null && now - state.pausedAt >= MAX_PAUSE_MS;
}

/**
 * A break length, which is bounded far tighter than a session (see
 * MAX_BREAK_SECONDS). Zero and below mean this sitting takes no breaks.
 */
function sanitizeBreak(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(MAX_BREAK_SECONDS, Math.round(n));
}

/** The reader's chosen break length, in seconds, or null for none. */
function preferredBreakSeconds(): number | null {
  try {
    return sanitizeBreak(readPreferences().breakMinutes * 60);
  } catch {
    return null;
  }
}

/**
 * The reader's rounds, for a sitting starting now at `targetSeconds`, or null
 * when rounds are off or the sitting is untimed, which has no end to roll
 * over at. The ordinary break is the break length from Settings, or five
 * minutes when breaks are switched off there, since rounds need one.
 */
function preferredCycle(targetSeconds: number | null, evenIfOff = false): TimerCycle | null {
  if (targetSeconds == null) return null;
  try {
    const prefs = readPreferences();
    if (!prefs.pomodoro && !evenIfOff) return null;
    return sanitizeCycle({
      every: prefs.roundsPerSet,
      longSeconds: prefs.longBreakMinutes * 60,
      shortSeconds: preferredBreakSeconds() ?? DEFAULT_SHORT_SECONDS,
      autoStart: prefs.autoStartBlocks,
    });
  } catch {
    return null;
  }
}

/** Whether the chime should sound at all. Off is a supported answer. */
function soundOn(): boolean {
  try {
    return readPreferences().sessionSound;
  } catch {
    return false;
  }
}

/**
 * A block target has to be a positive number of seconds inside the same
 * ceiling a session itself has; anything else means untimed.
 */
function sanitizeTarget(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.min(MAX_SESSION_SECONDS, Math.round(n));
}

function sanitizePendingLog(value: unknown): PendingTimerLog | null {
  if (!value || typeof value !== 'object') return null;
  const log = value as Partial<PendingTimerLog>;
  if (typeof log.courseId !== 'string' || log.courseId.trim() === '') return null;
  const durationSeconds = clampSessionSeconds(log.durationSeconds);
  if (durationSeconds <= 0) return null;
  const segments = sanitizeSegments(log.segments);
  return {
    courseId: log.courseId,
    taskId: typeof log.taskId === 'string' ? log.taskId : null,
    date: typeof log.date === 'string' && log.date.trim() ? log.date : isoDateFromMs(Date.now()),
    durationSeconds,
    // The chain is the authority where there is one: a hand-edited total
    // should not be able to disagree with the stretches it is made of.
    breakSeconds: segments.length
      ? totalBreakSeconds(segments)
      : clampSessionSeconds(log.breakSeconds),
    segments,
    recoveryReason:
      log.recoveryReason === 'idle' ||
      log.recoveryReason === 'away' ||
      log.recoveryReason === 'max' ||
      log.recoveryReason === 'break' ||
      log.recoveryReason === 'pause'
        ? log.recoveryReason
        : undefined,
    quiet: sanitizeQuiet(log.quiet, durationSeconds),
    ...(log.length === 'full' || log.length === 'quiet' ? { length: log.length } : {}),
    ...(typeof log.sittingId === 'string' && log.sittingId.trim() ? { sittingId: log.sittingId } : {}),
  };
}

function sanitizeQuiet(value: unknown, fullSeconds: number): PendingTimerLog['quiet'] {
  if (!value || typeof value !== 'object') return undefined;
  const quiet = value as NonNullable<PendingTimerLog['quiet']>;
  const at = Number(quiet.at);
  const durationSeconds = clampSessionSeconds(quiet.durationSeconds);
  if (!Number.isFinite(at) || durationSeconds <= 0 || durationSeconds >= fullSeconds) return undefined;
  const segments = sanitizeSegments(quiet.segments);
  return {
    at,
    durationSeconds,
    breakSeconds: segments.length ? totalBreakSeconds(segments) : clampSessionSeconds(quiet.breakSeconds),
    segments,
  };
}

function savePendingLog(log: PendingTimerLog | null): void {
  if (typeof window === 'undefined') return;
  if (log === null) {
    removeStorage(PENDING_STORAGE_KEY);
    removeStorage(PENDING_NOTIFICATION_KEY);
  } else {
    writeStorage(PENDING_STORAGE_KEY, JSON.stringify(log));
    notifyPendingLog(log);
  }
}

export function clearStoredTimerState(): void {
  saveActive(null);
  savePendingLog(null);
}

function loadPendingLog(): PendingTimerLog | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = readStorage(PENDING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = sanitizePendingLog(JSON.parse(raw));
    if (!parsed || isForgottenLog(parsed, Date.now())) {
      savePendingLog(null);
      return null;
    }
    return parsed;
  } catch {
    savePendingLog(null);
    return null;
  }
}

function saveActive(state: TimerState | null): void {
  if (typeof window === 'undefined') return;
  if (state === null) {
    removeStorage(STORAGE_KEY);
  } else {
    writeStorage(STORAGE_KEY, JSON.stringify(state));
  }
}

function activeMatches(a: TimerState | null, b: TimerState): boolean {
  return Boolean(
    a &&
      a.courseId === b.courseId &&
      a.taskId === b.taskId &&
      a.startedAt === b.startedAt &&
      a.startedDate === b.startedDate,
  );
}

function saveActiveIfCurrent(state: TimerState): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const current = sanitizeActive(JSON.parse(readStorage(STORAGE_KEY) || 'null'));
    if (!activeMatches(current, state)) return false;
    saveActive(state);
    return true;
  } catch {
    return false;
  }
}

/** How long the current stretch has run, in ms, unclamped. */
function stretchMsAt(state: TimerState, atMs: number): number {
  const liveMs = state.isPaused ? 0 : Math.max(0, atMs - state.startedAt);
  return Math.max(0, state.accumulatedMs) + liveMs;
}

/**
 * How long the *current stretch* has run. A break is clamped to its own much
 * tighter ceiling, so the number on screen can never claim more rest than the
 * database would accept.
 */
function stretchSecondsAt(state: TimerState, atMs: number): number {
  const seconds = stretchMsAt(state, atMs) / 1000;
  return state.phase === 'break' ? clampBreakSeconds(seconds) : clampSessionSeconds(seconds);
}

/** Wait until just past the stretch's next whole second. */
function msToNextSecond(state: TimerState, atMs: number): number {
  const into = stretchMsAt(state, atMs) % 1000;
  return 1000 - into + TICK_SLACK_MS;
}

function computeElapsed(state: TimerState): number {
  const safeState = sanitizeActive(state);
  if (!safeState) return 0;
  return stretchSecondsAt(safeState, Date.now());
}

/**
 * Focus and rest across the whole sitting, given the stretch in progress as
 * a number of seconds. Taking the stretch as a number rather than reading the
 * clock again is what keeps the dock's total and the timer's face on the same
 * second: two reads a few ms apart either side of a boundary used to disagree.
 */
function sittingTotals(
  state: TimerState,
  currentSeconds: number,
): { focusSeconds: number; breakSeconds: number } {
  let focus = 0;
  let rest = 0;
  for (const segment of state.segments) {
    if (segment.kind === 'break') rest += segment.seconds;
    else focus += segment.seconds;
  }
  if (state.phase === 'break') rest += currentSeconds;
  else focus += currentSeconds;
  return { focusSeconds: clampSessionSeconds(focus), breakSeconds: clampSessionSeconds(rest) };
}

/** Focus this sitting has accumulated against the 18h ceiling. */
function focusSecondsAt(state: TimerState, atMs: number): number {
  return sittingTotals(state, stretchSecondsAt(state, atMs)).focusSeconds;
}

/**
 * Write the stretch in progress into the chain and hand back the new one.
 *
 * A stretch that rounds to nothing is dropped rather than recorded: tapping
 * "end break" the instant the chime lands should not leave a zero-second
 * break in the record, and the database would refuse it anyway.
 */
function closeStretch(state: TimerState, atMs: number): SessionSegment[] {
  const seconds = stretchSecondsAt(state, atMs);
  if (seconds <= 0) return state.segments;
  return [
    ...state.segments,
    {
      kind: state.phase,
      ordinal: state.segments.length + 1,
      startedAt: new Date(state.stretchStartedAt).toISOString(),
      seconds,
      targetSeconds: state.phase === 'break' ? state.breakSeconds : state.targetSeconds,
    },
  ];
}

/**
 * End the block here and rest. The clock restarts on the break, from `from`:
 * now, or where the hold began when the break is filed from a pause (see
 * breakStartsAt). A held block's stretch counted nothing past the hold, so
 * closing it at either moment records the same block.
 */
function toBreakState(state: TimerState, atMs: number, breakSeconds: number, from = atMs): TimerState {
  return {
    ...state,
    phase: 'break',
    segments: closeStretch(state, atMs),
    breakSeconds,
    startedAt: from,
    stretchStartedAt: from,
    accumulatedMs: 0,
    // A break inherits nothing from the block: a session paused at the moment
    // its block ran out should come back to a break that is actually running,
    // not one frozen behind a pause the reader has forgotten about.
    isPaused: false,
    pausedAt: null,
    lastSeenAt: atMs,
    lastInputAt: atMs,
  };
}

/**
 * End the break and start the next block, at the same length as the last,
 * running from zero. Pressing End break is the reader saying they are back,
 * so the clock does not wait for a second press.
 */
function toFocusState(state: TimerState, atMs: number): TimerState {
  return {
    ...state,
    phase: 'focus',
    segments: closeStretch(state, atMs),
    startedAt: atMs,
    stretchStartedAt: atMs,
    accumulatedMs: 0,
    isPaused: false,
    pausedAt: null,
    lastSeenAt: atMs,
    lastInputAt: atMs,
  };
}

/**
 * Ring for the break now and arrange the note that ends it, `already`
 * seconds in for a break filed from a pause. One already past its length
 * gets no closing note: it would ring the moment it was arranged.
 *
 * Both are set going in, because the second one has to be on the audio clock
 * before the tab has any chance to be backgrounded. See lib/chime.ts.
 */
function announceBreak(breakSeconds: number, already = 0): void {
  cancelNotes();
  if (!soundOn()) return;
  const now = Date.now();
  noteAt('break', now, now);
  const left = breakSeconds - already;
  if (left > 0) noteAt('back', now + left * 1000, now);
}

function buildPendingLog(
  state: TimerState,
  stoppedAt: number,
  recoveryReason?: PendingTimerLog['recoveryReason'],
): PendingTimerLog | null {
  const safeState = sanitizeActive(state);
  if (!safeState) return null;
  const segments = sanitizeSegments(closeStretch(safeState, stoppedAt));
  const durationSeconds = clampSessionSeconds(
    segments.reduce((sum, segment) => (segment.kind === 'focus' ? sum + segment.seconds : sum), 0),
  );
  // A sitting that was nothing but a break has no hours to log and nothing
  // worth keeping the shape of.
  if (durationSeconds <= 0) return null;
  // Closed by the timer with under a minute on it: nothing to ask about later.
  // A reader who presses Finish is there to answer, so theirs still asks.
  if (recoveryReason && durationSeconds < SHORT_LOG_SECONDS) return null;
  // The same sitting cut where it went quiet, when that was a while ago.
  const at = quietPoint(safeState, stoppedAt);
  let quiet: PendingTimerLog['quiet'];
  if (at != null) {
    const cut = sanitizeSegments(closeStretch(safeState, at));
    const cutFocus = clampSessionSeconds(
      cut.reduce((sum, segment) => (segment.kind === 'focus' ? sum + segment.seconds : sum), 0),
    );
    if (cutFocus > 0 && cutFocus < durationSeconds) {
      quiet = { at, durationSeconds: cutFocus, breakSeconds: totalBreakSeconds(cut), segments: cut };
    }
  }
  return {
    courseId: safeState.courseId,
    taskId: safeState.taskId,
    date: safeState.startedDate,
    durationSeconds,
    breakSeconds: totalBreakSeconds(segments),
    segments,
    recoveryReason,
    ...(quiet ? { quiet } : {}),
    sittingId: safeState.sessionId,
  };
}

function loadActiveSnapshot(): { active: TimerState | null; pendingLog: PendingTimerLog | null } {
  if (typeof window === 'undefined') return { active: null, pendingLog: null };
  const existingPending = loadPendingLog();
  if (existingPending) {
    saveActive(null);
    return { active: null, pendingLog: existingPending };
  }

  try {
    const raw = readStorage(STORAGE_KEY);
    if (!raw) return { active: null, pendingLog: null };
    let parsed = sanitizeActive(JSON.parse(raw));
    if (!parsed) {
      saveActive(null);
      return { active: null, pendingLog: null };
    }

    const now = Date.now();
    const staleRunning = !parsed.isPaused && now - parsed.lastSeenAt >= STALE_RUNNING_MS;
    // Rounds that came due while the page was shut or asleep are run forward
    // to the second each was due. Not for a page gone four hours, which is
    // closed where it was last seen below, as it always was.
    if (!staleRunning) {
      const stepped = advanceCycle(parsed, now);
      if (stepped.events.length > 0) {
        parsed = stepped.state;
        saveActive(parsed);
      }
    }
    // A break past its ceiling closes the sitting where the ceiling was
    // reached. Returning to the tab the next morning should log yesterday's
    // study, not the night as rest.
    const breakOverrun =
      parsed.phase === 'break' && stretchSecondsAt(parsed, now) >= MAX_BREAK_SECONDS;
    const maxReached = focusSecondsAt(parsed, now) >= MAX_SESSION_SECONDS;
    // Held too long to still be the same sitting. Checked here as well as on
    // the open page, because the usual way it happens is a closed laptop.
    const heldTooLong = pauseOverrun(parsed, now);
    // Gone quiet while this page was closed or asleep: held, not stopped.
    const idle = !staleRunning && !breakOverrun && !maxReached && idleTripped(parsed, now);
    if (idle) {
      const pendingLog = buildPendingLog(parsed, now, 'idle');
      announceEnded(endedMessage('idle', pendingLog != null));
      saveActive(null);
      savePendingLog(pendingLog);
      return { active: null, pendingLog };
    }
    if (staleRunning || breakOverrun || maxReached || heldTooLong) {
      const stoppedAt = staleRunning
        ? parsed.lastSeenAt
        : breakOverrun
          ? parsed.startedAt + (MAX_BREAK_SECONDS * 1000 - parsed.accumulatedMs)
          : heldTooLong
            ? parsed.pausedAt ?? now
            : now;
      const reason: PendingTimerLog['recoveryReason'] = staleRunning
        ? 'away'
        : breakOverrun
          ? 'break'
          : heldTooLong
            ? 'pause'
            : 'max';
      const pendingLog = buildPendingLog(parsed, stoppedAt, reason);
      announceEnded(endedMessage(reason, pendingLog != null));
      saveActive(null);
      savePendingLog(pendingLog);
      return { active: null, pendingLog };
    }

    return { active: parsed, pendingLog: null };
  } catch {
    saveActive(null);
    return { active: null, pendingLog: null };
  }
}

export function TimerProvider({ children }: { children: React.ReactNode }) {
  const [active, setActive] = useState<TimerState | null>(null);
  const [pendingLog, setPendingLog] = useState<PendingTimerLog | null>(null);
  const [elapsedSeconds, setElapsed] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const tickRef = useRef<number | null>(null);
  const activeRef = useRef<TimerState | null>(null);
  const pendingLogRef = useRef<PendingTimerLog | null>(null);
  /** Which break the "break's up" notice has already been raised for. */
  const breakNoticeRef = useRef<string | null>(null);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    pendingLogRef.current = pendingLog;
  }, [pendingLog]);

  // Hydrate from storage on mount
  useEffect(() => {
    const snapshot = loadActiveSnapshot();
    if (snapshot.pendingLog) {
      pendingLogRef.current = snapshot.pendingLog;
      setPendingLog(snapshot.pendingLog);
      setElapsed(0);
    } else if (snapshot.active) {
      activeRef.current = snapshot.active;
      setActive(snapshot.active);
      setElapsed(computeElapsed(snapshot.active));
      // A reload mid-break took the old page's audio clock with it, and the
      // note that was sitting on it. Put it back on the new one. The context
      // may be suspended until the reader next touches the page, since this
      // is not a user gesture; that is what flushChime and the notification
      // are for.
      const resting = snapshot.active;
      if (resting.cycle) {
        armCycle(resting);
      } else if (resting.phase === 'break' && !resting.isPaused && resting.breakSeconds != null && soundOn()) {
        const left = resting.breakSeconds - computeElapsed(resting);
        if (left > 0) scheduleChime('back', left);
      }
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    const handlePageHide = () => {
      const current = activeRef.current;
      if (current) {
        // Refreshes and accidental closes should preserve the timer. A later
        // hydrate decides whether the absence was short enough to keep running.
        // Only while it is still stored: signing out wipes the device and then
        // leaves the page, and writing it back here handed a running clock to
        // whoever signed in next.
        saveActiveIfCurrent({ ...current, lastSeenAt: Date.now() });
      }
    };

    const syncFromStorage = () => {
      const snapshot = loadActiveSnapshot();
      // Where storage is refused (Safari private browsing, blocked cookies)
      // the timer lives in memory only, and an empty read means "nothing was
      // saved", not "the timer stopped". Clearing a running session on that
      // reading would throw the session away.
      if (!snapshot.active && !snapshot.pendingLog && activeRef.current && !hasWorkingStorage()) {
        setElapsed(computeElapsed(activeRef.current));
        return;
      }
      activeRef.current = snapshot.active;
      pendingLogRef.current = snapshot.pendingLog;
      setActive(snapshot.active);
      setPendingLog(snapshot.pendingLog);
      setElapsed(snapshot.active ? computeElapsed(snapshot.active) : 0);
      // A block the rhythm started while the page was away has nothing on
      // the audio clock yet. Already-arranged notes are not struck twice.
      if (snapshot.active?.cycle) armCycle(snapshot.active);
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      syncFromStorage();
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY && event.key !== PENDING_STORAGE_KEY) return;
      syncFromStorage();
    };

    // A backgrounded tab has its intervals throttled to about once a minute,
    // and a phone that sleeps stops firing them at all. Elapsed time is read
    // from the wall clock rather than counted up, so nothing drifts, but the
    // reading on screen would be as stale as the last fire. Re-reading on the
    // way back is what makes the first frame after a return correct.
    const handleVisibility = () => {
      if (document.hidden) {
        const current = activeRef.current;
        if (current) saveActiveIfCurrent({ ...current, lastSeenAt: Date.now() });
        return;
      }
      // A note whose moment passed while the audio context was suspended,
      // which is what a locked phone does to it, never arrived and never
      // will. Ringing it a minute late still tells the reader what happened.
      flushChime();
      syncFromStorage();
      // Coming back to the page is a person at it.
      markInput();
    };

    // The last sign of a person, for the idle rule. Written to the state on
    // every event, but to storage at most every fifteen seconds, since a
    // scroll fires sixty times a second.
    let lastWrite = 0;
    const markInput = () => {
      const current = activeRef.current;
      if (!current) return;
      const now = Date.now();
      if (now - current.lastInputAt < 2000) return;
      const next = { ...current, lastInputAt: now };
      activeRef.current = next;
      if (now - lastWrite >= 15000) {
        lastWrite = now;
        saveActiveIfCurrent(next);
      }
    };
    const inputEvents = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;
    for (const name of inputEvents) {
      window.addEventListener(name, markInput, { capture: true, passive: true });
    }

    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
      for (const name of inputEvents) {
        window.removeEventListener(name, markInput, { capture: true });
      }
    };
  }, []);

  /** End the sitting for the reader and hold it on the log sheet. */
  const closeOut = useCallback(
    (current: TimerState, stoppedAt: number, reason: PendingTimerLog['recoveryReason']) => {
      cancelNotes();
      breakNoticeRef.current = null;
      const log = buildPendingLog(current, stoppedAt, reason);
      announceEnded(endedMessage(reason, log != null));
      activeRef.current = null;
      setActive(null);
      saveActive(null);
      setElapsed(0);
      if (log) {
        pendingLogRef.current = log;
        setPendingLog(log);
        savePendingLog(log);
      }
    },
    [],
  );

  // A held clock does not tick, so the pause ceiling is looked at on a slow
  // timer of its own. Storage is looked at on every return to the page as
  // well; this is for the tab that was open on it the whole time.
  useEffect(() => {
    if (!active || !active.isPaused) return;
    const check = () => {
      const current = activeRef.current;
      if (current && pauseOverrun(current, Date.now())) {
        closeOut(current, current.pausedAt ?? Date.now(), 'pause');
      }
    };
    check();
    const id = window.setInterval(check, 30 * 1000);
    return () => window.clearInterval(id);
  }, [active, closeOut]);

  // Keep ticking, once a second, on the second.
  useEffect(() => {
    if (!active || active.isPaused) {
      if (tickRef.current) {
        window.clearTimeout(tickRef.current);
        tickRef.current = null;
      }
      return;
    }
    let lastCheckpoint = Date.now();

    const tick = () => {
      const now = Date.now();
      let current = activeRef.current;
      if (!current) return;
      if (!current.isPaused && now - current.lastSeenAt >= STALE_RUNNING_MS) {
        closeOut(current, current.lastSeenAt, 'away');
        return;
      }
      // Rounds: a block whose length is up rolls into its break, a break
      // that is up sets out the next block. Dated to when each was due, so a
      // tab throttled in the background lands on the same second.
      const stepped = advanceCycle(current, now);
      if (stepped.events.length > 0) {
        current = stepped.state;
        activeRef.current = current;
        setActive(current);
        saveIfSameSitting(current);
        breakNoticeRef.current = null;
        armCycle(current, now);
        noticeCycle(stepped.events, current);
        // Held at zero after the break: nothing left to tick.
        if (current.isPaused) {
          setElapsed(0);
          return;
        }
      }
      // No sign of anybody for too long: held for the reader to decide, the
      // log sheet opening already trimmed to where it went quiet.
      if (idleTripped(current, now)) {
        closeOut(current, now, 'idle');
        return;
      }

      // A note whose moment passed while the context was asleep is rung late
      // here rather than not at all.
      flushChime();

      const stretch = stretchSecondsAt(current, now);

      if (current.phase === 'break') {
        // Rest has its own, much tighter ceiling: a timer left sitting on a
        // break overnight closes the sitting out at the last believable
        // moment instead of recording the night as considered rest.
        if (!current.isPaused && stretch >= MAX_BREAK_SECONDS) {
          closeOut(
            current,
            current.startedAt + (MAX_BREAK_SECONDS * 1000 - current.accumulatedMs),
            'break',
          );
          return;
        }
        // The break is up. The chime was arranged when it started; this is
        // the nudge for a phone that is face down, and it fires once.
        if (current.breakSeconds != null && stretch >= current.breakSeconds) {
          const key = `${current.sessionId}:${current.segments.length}`;
          if (breakNoticeRef.current !== key) {
            breakNoticeRef.current = key;
            notifyBreakOver();
          }
        }
      } else {
        // The 18h ceiling used to be enforced only on the way back from
        // storage. A tab left open past it kept counting while the readout sat
        // clamped at 18:00:00, so the number on screen stopped being the number
        // being measured, and stopping then logged a silently truncated 18h.
        // The ceiling has to close the session where it is reached. It counts
        // focus, because rest is not what it is protecting.
        const priorFocusMs = current.segments.reduce(
          (sum, segment) => (segment.kind === 'focus' ? sum + segment.seconds * 1000 : sum),
          0,
        );
        const liveMs = now - current.startedAt;
        if (!current.isPaused && priorFocusMs + current.accumulatedMs + liveMs >= MAX_TIMER_MS) {
          closeOut(
            current,
            current.startedAt + (MAX_TIMER_MS - priorFocusMs - current.accumulatedMs),
            'max',
          );
          return;
        }
      }
      // setElapsed on every fire re-rendered every consumer four times a
      // second to show the same digits. Only whole seconds are ever
      // displayed, so only whole seconds are published.
      setElapsed((prev) => {
        const next = stretchSecondsAt(current, now);
        return next === prev ? prev : next;
      });
      if (now - lastCheckpoint >= RUNNING_CHECKPOINT_MS) {
        lastCheckpoint = now;
        const checkpoint = { ...current, lastSeenAt: now };
        activeRef.current = checkpoint;
        saveActiveIfCurrent(checkpoint);
      }
      // A backgrounded tab fires this late or not at all; nothing here
      // counts ticks, so a late one only means a late redraw.
      tickRef.current = window.setTimeout(tick, msToNextSecond(current, Date.now()));
    };
    tickRef.current = window.setTimeout(tick, msToNextSecond(active, Date.now()));
    return () => {
      if (tickRef.current) window.clearTimeout(tickRef.current);
      tickRef.current = null;
    };
  }, [active, closeOut]);

  const start = useCallback(
    (courseId: string, taskId: string | null = null, targetSeconds: number | null = null) => {
    if (!courseId.trim()) return;
    const snapshot = loadActiveSnapshot();
    const existingPending = pendingLogRef.current ?? snapshot.pendingLog;
    if (existingPending) {
      activeRef.current = null;
      pendingLogRef.current = existingPending;
      setActive(null);
      setPendingLog(existingPending);
      saveActive(null);
      setElapsed(0);
      return;
    }
    // Starting the timer on the course it is already running on is a no-op,
    // not a restart. It used to build a fresh TimerState with accumulatedMs
    // back at zero, so tapping "start" on the course already on the clock
    // threw away everything logged so far without a word.
    const running = activeRef.current ?? snapshot.active;
    if (running && running.courseId === courseId && running.taskId === taskId) {
      // Same sitting, possibly re-armed with a different block length. The
      // clock carries on; only the target it is measured against moves.
      const next = { ...running, targetSeconds: sanitizeTarget(targetSeconds), lastInputAt: Date.now() };
      activeRef.current = next;
      setActive(next);
      saveActive(next);
      setElapsed(computeElapsed(next));
      if (next.cycle) rearmCycle(next);
      return;
    }
    if (snapshot.active && !activeMatches(activeRef.current, snapshot.active)) {
      activeRef.current = snapshot.active;
      setActive(snapshot.active);
      setElapsed(computeElapsed(snapshot.active));
      return;
    }
    const now = Date.now();
    const cycle = preferredCycle(sanitizeTarget(targetSeconds));
    const next: TimerState = {
      courseId,
      taskId,
      startedAt: now,
      startedDate: plannerDate(new Date(now)),
      accumulatedMs: 0,
      isPaused: false,
      pausedAt: null,
      lastSeenAt: now,
      lastInputAt: now,
      targetSeconds: sanitizeTarget(targetSeconds),
      sessionId: `s${now}-${Math.random().toString(36).slice(2, 8)}`,
      phase: 'focus',
      // Read once, at the start, so changing the preference mid-sitting does
      // not silently move the break the reader is already counting on.
      breakSeconds: cycle ? cycle.shortSeconds : preferredBreakSeconds(),
      cycle,
      sittingStartedAt: now,
      stretchStartedAt: now,
      segments: [],
      epoch: 0,
    };
    maybeRequestTimerNotificationPermission();
    // Every browser refuses to open an audio context outside a user gesture,
    // and one opened later is born suspended, so the chime arranged half an
    // hour from now would never sound. This click is the gesture.
    primeChime();
    playSound('start');
    breakNoticeRef.current = null;
    if (next.cycle) rearmCycle(next);
    // A new sitting is what "did the line work?" means. Fails silently and
    // does nothing at all if no Next Mark was shown recently.
    void logSessionFollowed(courseId);
    activeRef.current = next;
    setActive(next);
    saveActive(next);
    pendingLogRef.current = null;
    setPendingLog(null);
    savePendingLog(null);
    setElapsed(0);
    },
    [],
  );

  // Everything that goes through here is the reader doing something to the
  // clock, which is the plainest input there is.
  const applyActive = useCallback((input: TimerState) => {
    const next = { ...input, lastInputAt: Date.now() };
    activeRef.current = next;
    setActive(next);
    saveActive(next);
    setElapsed(computeElapsed(next));
  }, []);

  /**
   * "+5 min", on whichever stretch is running. Only means anything to a
   * stretch with a target: an open session has nothing to push out, so the
   * call is dropped rather than silently turning it into one.
   */
  const extend = useCallback(
    (seconds: number) => {
      const running = activeRef.current;
      if (!running) return;

      if (running.phase === 'break') {
        if (running.breakSeconds == null) return;
        const breakSeconds = sanitizeBreak(running.breakSeconds + seconds);
        if (breakSeconds == null) return;
        const next = { ...running, breakSeconds };
        breakNoticeRef.current = null;
        if (next.cycle) {
          rearmCycle(next);
          applyActive(next);
          return;
        }
        // The note that ends the break went onto the audio clock when the
        // break started, so pushing the break out has to move it too.
        cancelNotes();
        if (soundOn()) {
          const left = breakSeconds - stretchSecondsAt(next, Date.now());
          if (left > 0) scheduleChime('back', left);
        }
        breakNoticeRef.current = null;
        applyActive(next);
        return;
      }

      if (running.targetSeconds == null) return;
      const next = { ...running, targetSeconds: sanitizeTarget(running.targetSeconds + seconds) };
      // With rounds, the block's end and its break's are on the audio clock.
      if (next.cycle) rearmCycle(next);
      applyActive(next);
    },
    [applyActive],
  );

  /**
   * End the block here and rest.
   *
   * Only reached by hand from the timer. Turning breaks off in Appearance and
   * then asking for one explicitly is not a contradiction, so it falls back
   * to a sensible five rather than refusing.
   */
  const startBreak = useCallback(
    (seconds?: number) => {
      const running = activeRef.current;
      if (!running || running.phase === 'break') return;
      const now = Date.now();
      const from = breakStartsAt(running, now);
      // With rounds, a block ended by hand is still a round, and the break
      // after the last of a set is still the long one.
      const rounds = running.cycle ? roundsDone(closeStretch(running, now)) : 0;
      const breakSeconds =
        sanitizeBreak(seconds) ??
        (running.cycle ? breakAfter(running.cycle, rounds) : null) ??
        running.breakSeconds ??
        preferredBreakSeconds() ??
        DEFAULT_BREAK_SECONDS;
      primeChime();
      announceBreak(breakSeconds, (now - from) / 1000);
      breakNoticeRef.current = null;
      applyActive(toBreakState(running, now, breakSeconds, from));
    },
    [applyActive],
  );

  /** End the break and start the next block at the same length as the last. */
  const endBreak = useCallback(() => {
    const running = activeRef.current;
    if (!running || running.phase !== 'break') return;
    cancelNotes();
    playSound('start');
    breakNoticeRef.current = null;
    const next = toFocusState(running, Date.now());
    if (next.cycle) {
      // A long break ended by hand: the next break is an ordinary one.
      next.breakSeconds = next.cycle.shortSeconds;
      armCycle(next);
    }
    applyActive(next);
  }, [applyActive]);

  /**
   * The block a note written now belongs to: the last focus stretch in the
   * chain. Finding it by walking back rather than assuming `length - 1`,
   * because a break of zero seconds is dropped rather than recorded and the
   * positions do not always alternate.
   */
  const noteLastBlock = useCallback(
    (note: string) => {
      const running = activeRef.current;
      if (!running || running.phase !== 'break') return;
      let index = -1;
      for (let i = running.segments.length - 1; i >= 0; i -= 1) {
        if (running.segments[i].kind === 'focus') {
          index = i;
          break;
        }
      }
      if (index === -1) return;
      const current = running.segments[index].note ?? '';
      if (current === note) return;
      applyActive({
        ...running,
        segments: running.segments.map((segment, i) =>
          i === index ? { ...segment, note } : segment,
        ),
      });
    },
    [applyActive],
  );

  /** Re-arm the break length mid-sitting. Null stops the sitting taking them. */
  const setBreakLength = useCallback(
    (seconds: number | null) => {
      const running = activeRef.current;
      if (!running) return;
      const breakSeconds = seconds == null ? null : sanitizeBreak(seconds);
      const next: TimerState = { ...running, breakSeconds };
      if (running.cycle) {
        // No breaks means no rounds. Otherwise the length chosen becomes the
        // ordinary break's, unless it was chosen on the long one, where it
        // only moves the break in progress.
        const onLong =
          running.phase === 'break' && readRound(running.cycle, 'break', running.segments).long;
        next.cycle =
          breakSeconds == null ? null : onLong ? running.cycle : { ...running.cycle, shortSeconds: breakSeconds };
      }

      if (next.cycle) {
        breakNoticeRef.current = null;
        rearmCycle(next);
        applyActive(next);
        return;
      }

      if (running.phase === 'break') {
        cancelNotes();
        breakNoticeRef.current = null;
        // Switching breaks off while resting is a way of ending the break.
        if (breakSeconds == null) {
          applyActive(toFocusState(next, Date.now()));
          return;
        }
        if (soundOn()) {
          const left = breakSeconds - stretchSecondsAt(next, Date.now());
          if (left > 0) scheduleChime('back', left);
        }
      }
      applyActive(next);
    },
    [applyActive],
  );

  const setPomodoro = useCallback(
    (on: boolean) => {
      updatePreferences({ pomodoro: on });
      let running = activeRef.current;
      if (!running) return;
      if (!on) {
        if (!running.cycle) return;
        cancelNotes();
        breakNoticeRef.current = null;
        // Off mid-break: the break runs on to its length, by hand from here.
        if (running.phase === 'break' && running.breakSeconds != null && soundOn() && !running.isPaused) {
          const left = running.breakSeconds - stretchSecondsAt(running, Date.now());
          if (left > 0) scheduleChime('back', left);
        }
        // A session that was untimed before the pomodoro goes back to untimed.
        applyActive(
          running.openScreen
            ? { ...running, cycle: null, targetSeconds: null, openScreen: false }
            : { ...running, cycle: null },
        );
        return;
      }
      if (running.cycle) return;
      // Untimed: the pomodoro needs a length, so the block becomes its 25.
      if (running.targetSeconds == null) {
        running = { ...running, targetSeconds: POMODORO_SECONDS, openScreen: true };
      }
      const target = running.targetSeconds ?? POMODORO_SECONDS;
      const cycle = preferredCycle(target, true);
      if (!cycle) return;
      const now = Date.now();
      breakNoticeRef.current = null;
      // A block already into overrun rests from now. Rolled over where it
      // was due, the overrun it just worked would be filed as rest.
      if (
        running.phase === 'focus' &&
        !running.isPaused &&
        stretchSecondsAt(running, now) >= target
      ) {
        const withCycle: TimerState = { ...running, cycle };
        const breakSeconds = breakAfter(cycle, roundsDone(closeStretch(withCycle, now)));
        primeChime();
        announceBreak(breakSeconds);
        applyActive({ ...toBreakState(withCycle, now, breakSeconds), cycle });
        return;
      }
      const next: TimerState = {
        ...running,
        cycle,
        breakSeconds: running.phase === 'break' ? running.breakSeconds : cycle.shortSeconds,
      };
      primeChime();
      rearmCycle(next);
      applyActive(next);
    },
    [applyActive],
  );

  const recoverStaleRunningTimer = useCallback((state: TimerState, now: number): PendingTimerLog | null => {
    const safeState = sanitizeActive(state);
    if (!safeState || safeState.isPaused || now - safeState.lastSeenAt < STALE_RUNNING_MS) {
      return null;
    }
    const log = buildPendingLog(safeState, safeState.lastSeenAt, 'away');
    announceEnded(endedMessage('away', log != null));
    activeRef.current = null;
    setActive(null);
    saveActive(null);
    setElapsed(0);
    if (log) {
      pendingLogRef.current = log;
      setPendingLog(log);
      savePendingLog(log);
    }
    return log;
  }, []);

  /* Both read the ref, like every other action here. They used to build the
     next state from React's copy, which trails the ref by whatever the tick's
     checkpoint and the input tracker have written since the last render. */
  const pause = useCallback(() => {
    const current = activeRef.current;
    if (!current || current.isPaused) return;
    const now = Date.now();
    if (recoverStaleRunningTimer(current, now)) return;
    // A break's closing note is on the audio clock and does not know the
    // break has stopped counting. Held, it would ring on the old time.
    if (current.phase === 'break' || current.cycle) cancelNotes();
    playSound('pause');
    applyActive({
      ...current,
      accumulatedMs: Math.min(MAX_TIMER_MS, stretchMsAt(current, now)),
      isPaused: true,
      pausedAt: now,
      lastSeenAt: now,
    });
  }, [applyActive, recoverStaleRunningTimer]);

  const resume = useCallback(() => {
    const current = activeRef.current;
    if (!current || !current.isPaused) return;
    const now = Date.now();
    // Held past the ceiling in a tab whose check has not come round yet.
    // Letting it go now would run yesterday's sitting on into today.
    if (pauseOverrun(current, now)) {
      closeOut(current, current.pausedAt ?? now, 'pause');
      return;
    }
    const next: TimerState = {
      ...current,
      startedAt: now,
      // A block set out after a break and not yet started begins now, not
      // when the break ended, so the chain and the finish time read true.
      stretchStartedAt: current.accumulatedMs === 0 ? now : current.stretchStartedAt,
      isPaused: false,
      pausedAt: null,
      lastSeenAt: now,
    };
    // Put the break's closing note back where the break now ends.
    if (next.cycle) {
      rearmCycle(next);
    } else if (next.phase === 'break' && next.breakSeconds != null && soundOn()) {
      const left = next.breakSeconds - stretchSecondsAt(next, now);
      if (left > 0) scheduleChime('back', left);
    }
    // The start of a held block is a click, and a click is what the browser
    // wants before it lets the audio context run.
    primeChime();
    playSound('start');
    applyActive(next);
  }, [applyActive, closeOut]);

  const cancel = useCallback(() => {
    cancelNotes();
    breakNoticeRef.current = null;
    activeRef.current = null;
    setActive(null);
    saveActive(null);
    setElapsed(0);
  }, []);

  const restartBlock = useCallback(() => {
    const current = activeRef.current;
    if (!current || current.phase !== 'focus') return;
    const now = Date.now();
    primeChime();
    playSound('start');
    breakNoticeRef.current = null;
    const next: TimerState = {
      ...current,
      startedAt: now,
      stretchStartedAt: now,
      accumulatedMs: 0,
      isPaused: false,
      pausedAt: null,
      lastSeenAt: now,
    };
    if (next.cycle) rearmCycle(next);
    applyActive(next);
  }, [applyActive]);

  const stop = useCallback(() => {
    const current = activeRef.current;
    if (!current) return null;
    cancelNotes();
    playSound('stop');
    breakNoticeRef.current = null;
    const now = Date.now();
    const staleRecovered = recoverStaleRunningTimer(current, now);
    if (staleRecovered) return staleRecovered;
    const result = buildPendingLog(current, now);
    activeRef.current = null;
    setActive(null);
    saveActive(null);
    setElapsed(0);
    if (result) {
      pendingLogRef.current = result;
      setPendingLog(result);
      savePendingLog(result);
    } else {
      // Finishing something that was all break leaves no sheet to open, and
      // used to leave the reader on a screen that quietly sent them home.
      announceEnded('That sitting had no study time in it, so there was nothing to log.');
    }
    return result;
  }, [recoverStaleRunningTimer]);

  const chooseLength = useCallback((length: LoggedLength) => {
    if (!pendingLogRef.current) return;
    const next = { ...pendingLogRef.current, length };
    pendingLogRef.current = next;
    setPendingLog(next);
    savePendingLog(next);
  }, []);

  const clearPendingLog = useCallback(() => {
    pendingLogRef.current = null;
    setPendingLog(null);
    savePendingLog(null);
  }, []);

  const adopt = useCallback((sitting: AdoptableSitting) => {
    const snapshot = loadActiveSnapshot();
    if (activeRef.current || pendingLogRef.current || snapshot.active || snapshot.pendingLog) return false;
    const next = sanitizeActive({ ...sitting, epoch: sitting.epoch + 1, lastInputAt: Date.now() });
    if (!next) return false;
    // The tap on Take over is the gesture the audio context wants.
    primeChime();
    if (next.cycle) {
      rearmCycle(next);
    } else if (next.phase === 'break' && !next.isPaused && next.breakSeconds != null && soundOn()) {
      const left = next.breakSeconds - computeElapsed(next);
      if (left > 0) scheduleChime('back', left);
    }
    breakNoticeRef.current = null;
    activeRef.current = next;
    setActive(next);
    saveActive(next);
    setElapsed(computeElapsed(next));
    return true;
  }, []);

  const handOff = useCallback((label: string) => {
    if (!activeRef.current) return;
    cancelNotes();
    breakNoticeRef.current = null;
    activeRef.current = null;
    setActive(null);
    saveActive(null);
    setElapsed(0);
    announceEnded(`Your ${label} took this session over. It carries on there.`);
  }, []);

  const clearTimerState = useCallback(() => {
    cancelNotes();
    breakNoticeRef.current = null;
    activeRef.current = null;
    pendingLogRef.current = null;
    setActive(null);
    setPendingLog(null);
    setElapsed(0);
    clearStoredTimerState();
  }, []);

  /* The sitting's running totals, read off the same second the face shows,
     so the dock and the timer never sit one apart. */
  const totals = useMemo(
    () => (active ? sittingTotals(active, elapsedSeconds) : { focusSeconds: 0, breakSeconds: 0 }),
    [active, elapsedSeconds],
  );

  /* Seeds the field on the break screen, so a reload mid-break comes back to
     what was already typed rather than to an empty line. */
  const lastBlockNote = useMemo(() => {
    if (!active || active.phase !== 'break') return '';
    for (let i = active.segments.length - 1; i >= 0; i -= 1) {
      if (active.segments[i].kind === 'focus') return active.segments[i].note ?? '';
    }
    return '';
  }, [active]);

  const onBreak = active?.phase === 'break';
  const breakTarget = active?.breakSeconds ?? null;
  const state = useMemo<TimerStateValue>(
    () => ({
      hydrated,
      active,
      pendingLog,
      onBreak,
      breakTarget,
      start,
      extend,
      startBreak,
      endBreak,
      setBreakLength,
      setPomodoro,
      noteLastBlock,
      lastBlockNote,
      pause,
      resume,
      cancel,
      restartBlock,
      clearPendingLog,
      chooseLength,
      clearTimerState,
      stop,
      adopt,
      handOff,
    }),
    [
      hydrated,
      active,
      pendingLog,
      onBreak,
      breakTarget,
      start,
      extend,
      startBreak,
      endBreak,
      setBreakLength,
      setPomodoro,
      noteLastBlock,
      lastBlockNote,
      pause,
      resume,
      cancel,
      restartBlock,
      clearPendingLog,
      chooseLength,
      clearTimerState,
      stop,
      adopt,
      handOff,
    ],
  );
  const clock = useMemo<TimerClock>(
    () => ({ elapsedSeconds, focusSeconds: totals.focusSeconds, breakSeconds: totals.breakSeconds }),
    [elapsedSeconds, totals],
  );

  return (
    <TimerStateContext.Provider value={state}>
      <TimerClockContext.Provider value={clock}>{children}</TimerClockContext.Provider>
    </TimerStateContext.Provider>
  );
}

/** The timer without its clock: whether a sitting runs, and what to do to it. */
export function useTimerState(): TimerStateValue {
  const ctx = useContext(TimerStateContext);
  if (!ctx) throw new Error('useTimerState must be used within a TimerProvider');
  return ctx;
}

/** Only the running totals, for a leaf that draws them. Re-renders every second. */
export function useTimerClock(): TimerClock {
  const ctx = useContext(TimerClockContext);
  if (!ctx) throw new Error('useTimerClock must be used within a TimerProvider');
  return ctx;
}

/** All of it, state and clock. Re-renders every second while a sitting runs. */
export function useTimer(): TimerContextValue {
  const state = useTimerState();
  const clock = useTimerClock();
  return useMemo(() => ({ ...state, ...clock }), [state, clock]);
}
