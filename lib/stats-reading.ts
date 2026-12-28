import type { Session } from './data';
import { clampSessionSeconds, isLoggableDuration } from './session-safety';
import { addDays, isoDate, startOfWeek } from './utils';

/**
 * The Stats page's own readings: the things to chase.
 *
 * Everything else on that page says how much was studied. These say what
 * the next sitting would change: a record it would break, last week it would
 * pass, the hour count it would carry over a line. All of it is read off the
 * logged sessions on every render and nothing is stored, same as the
 * progression layer, so the page can never disagree with the log under it.
 */

const DAY_MS = 86_400_000;

function logged(sessions: Session[]): Session[] {
  return sessions.filter((s) => isLoggableDuration(s.durationSeconds));
}

function byDay(sessions: Session[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of logged(sessions)) {
    out.set(s.date, (out.get(s.date) ?? 0) + clampSessionSeconds(s.durationSeconds));
  }
  return out;
}


/* ------------------------------------------------------------------ */
/* Records                                                              */
/* ------------------------------------------------------------------ */

export interface Best {
  /** The best there has been. */
  best: number;
  /** When it was set: an iso day, or the Monday of the week. */
  at: string | null;
  /** The one in progress that could take it. */
  current: number;
}

export interface Records {
  sitting: Best;
  day: Best;
  week: Best;
  /**
   * Whether there is enough behind the records to call them records: two
   * distinct weeks and ten sessions (RECORDS_MIN_*). Before that every
   * session would be one.
   */
  settled: boolean;
}

/** What it takes before a figure is a record rather than the first of its kind. */
export const RECORDS_MIN_WEEKS = 2;
export const RECORDS_MIN_SESSIONS = 10;

export function readRecords(sessions: Session[], today = isoDate()): Records {
  // A sitting closed for the reader (held after no input, recovered, cut at
  // a ceiling) still counts as hours, but it is not a length they chose, so
  // it sets no record.
  const rows = logged(sessions).filter((s) => !s.recovery);

  // Longest sitting, against the longest one today.
  let sitting: Best = { best: 0, at: null, current: 0 };
  for (const s of rows) {
    const sec = clampSessionSeconds(s.durationSeconds);
    if (sec > sitting.best) sitting = { ...sitting, best: sec, at: s.date };
    if (s.date === today && sec > sitting.current) sitting.current = sec;
  }

  // Biggest day, against today.
  const days = byDay(rows);
  const day: Best = { best: 0, at: null, current: days.get(today) ?? 0 };
  for (const [iso, sec] of days) {
    if (sec > day.best) {
      day.best = sec;
      day.at = iso;
    }
  }

  // Best week, against this one.
  const thisWeek = isoDate(startOfWeek(new Date(today + 'T12:00:00')));
  const weeks = new Map<string, number>();
  for (const [iso, sec] of days) {
    const monday = isoDate(startOfWeek(new Date(iso + 'T12:00:00')));
    weeks.set(monday, (weeks.get(monday) ?? 0) + sec);
  }
  const week: Best = { best: 0, at: null, current: weeks.get(thisWeek) ?? 0 };
  for (const [monday, sec] of weeks) {
    if (sec > week.best) {
      week.best = sec;
      week.at = monday;
    }
  }

  const weeksSeen = new Set(rows.map((s) => isoDate(startOfWeek(new Date(s.date + 'T12:00:00')))));
  const settled = weeksSeen.size >= RECORDS_MIN_WEEKS && rows.length >= RECORDS_MIN_SESSIONS;
  return { sitting, day, week, settled };
}

/* ------------------------------------------------------------------ */
/* The race against another week                                       */
/* ------------------------------------------------------------------ */

/**
 * What this week is raced against. Last week is the obvious one and the
 * harshest after a good week; a usual week is the middle of every whole week
 * before this one, empty ones included, so one big week does not set the
 * bar; the best week is the one to chase when last week was a quiet one.
 */
export type PaceAgainst = 'last' | 'usual' | 'best';

export interface Pace {
  /** Running totals, Monday first, seven of them. */
  thisWeek: number[];
  /** The week raced against, as running totals. */
  lastWeek: number[];
  /** Monday is 0. */
  todayIndex: number;
  /** Seconds ahead of the other week by this point in it. Negative is behind. */
  lead: number;
  /** What the other week came to in all. */
  lastTotal: number;
  against: PaceAgainst;
  /** The other week in a sentence: "last week", "a usual week", "your best week". */
  name: string;
}

/** Whole weeks before this one needed before a usual week means anything. */
export const USUAL_MIN_WEEKS = 3;

export const PACE_NAMES: Record<PaceAgainst, string> = {
  last: 'last week',
  usual: 'a usual week',
  best: 'your best week',
};

function runningFrom(days: Map<string, number>, from: string): number[] {
  const out: number[] = [];
  let sum = 0;
  for (let i = 0; i < 7; i++) {
    sum += days.get(addDays(from, i)) ?? 0;
    out.push(sum);
  }
  return out;
}

/** Every whole week from the first one logged up to last week, Mondays, oldest first. */
function priorMondays(days: Map<string, number>, mondayIso: string): string[] {
  let first: string | null = null;
  for (const iso of days.keys()) if (!first || iso < first) first = iso;
  if (!first) return [];
  const out: string[] = [];
  for (
    let m = isoDate(startOfWeek(new Date(first + 'T12:00:00')));
    m < mondayIso;
    m = addDays(m, 7)
  ) {
    out.push(m);
  }
  return out;
}

/** Which of the other weeks there is enough behind to race against. */
export function paceChoices(sessions: Session[], today = isoDate()): Record<PaceAgainst, boolean> {
  const days = byDay(sessions);
  const mondayIso = isoDate(startOfWeek(new Date(today + 'T12:00:00')));
  const prior = priorMondays(days, mondayIso);
  const anyPrior = prior.some((m) => runningFrom(days, m)[6] > 0);
  return { last: true, usual: prior.length >= USUAL_MIN_WEEKS, best: anyPrior };
}

export function readPace(
  sessions: Session[],
  today = isoDate(),
  against: PaceAgainst = 'last',
): Pace {
  const days = byDay(sessions);
  const monday = startOfWeek(new Date(today + 'T12:00:00'));
  const mondayIso = isoDate(monday);
  const lastMondayIso = addDays(mondayIso, -7);
  const todayIndex = Math.round(
    (new Date(today + 'T12:00:00').getTime() - new Date(mondayIso + 'T12:00:00').getTime()) /
      DAY_MS,
  );

  const thisWeek = runningFrom(days, mondayIso);
  let other = runningFrom(days, lastMondayIso);
  const prior = priorMondays(days, mondayIso);
  if (against === 'usual' && prior.length > 0) {
    const weeks = prior.map((m) => runningFrom(days, m));
    other = Array.from({ length: 7 }, (_, i) => medianOf(weeks.map((w) => w[i])));
    // Medians taken a day at a time can dip; a running total cannot.
    for (let i = 1; i < 7; i++) other[i] = Math.max(other[i], other[i - 1]);
  } else if (against === 'best' && prior.length > 0) {
    let best = other;
    for (const m of prior) {
      const week = runningFrom(days, m);
      if (week[6] > best[6]) best = week;
    }
    other = best;
  }

  return {
    thisWeek,
    lastWeek: other,
    todayIndex,
    lead: thisWeek[todayIndex] - other[todayIndex],
    lastTotal: other[6],
    against,
    name: PACE_NAMES[against],
  };
}

function medianOf(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = (sorted.length - 1) / 2;
  return (sorted[Math.floor(mid)] + sorted[Math.ceil(mid)]) / 2;
}

/* ------------------------------------------------------------------ */
/* The next line in the hour count                                      */
/* ------------------------------------------------------------------ */

const MILESTONES = [1, 5, 10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 750, 1000];

export interface Milestone {
  /** The line already crossed, in hours. 0 before the first. */
  from: number;
  /** The next one. */
  to: number;
  /** Seconds still to go. */
  remaining: number;
}

export function readMilestone(totalSeconds: number): Milestone {
  const hours = totalSeconds / 3600;
  let to = MILESTONES.find((m) => m > hours);
  if (to === undefined) to = (Math.floor(hours / 250) + 1) * 250;
  const from = [...MILESTONES].reverse().find((m) => m <= hours) ?? 0;
  const start = to > 1000 ? to - 250 : from;
  return {
    from: start,
    to,
    remaining: Math.max(0, to * 3600 - totalSeconds),
  };
}
