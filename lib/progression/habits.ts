import type { Course, Session, SessionSegment, Task } from '../data';
import { isLoggableDuration } from '../session-safety';
import { LONG_SITTING_SECONDS } from '../timer-idle';
import { medianPace, readingPairs, type ReadingPair } from '../derive';
import {
  HABIT_MIN_BLOCKS,
  HABIT_MIN_SITTINGS,
  REACHABLE_SECONDS,
  REACH_MAX_SECONDS,
  REACH_MIN_SECONDS,
  USUAL_STOP_SHARE,
} from './constants';

/**
 * What the term has taught the app about how this reader studies.
 *
 * How long a sitting runs, how long a block runs, when in the day the work
 * happens, and how fast the reading goes on each course. None of it is a
 * target and none of it is compared to anybody else.
 *
 * Every figure is a median, so one heroic evening does not redefine "usually",
 * and every figure is withheld until there is enough behind it to be a
 * habit rather than a coincidence (the HABIT_MIN_* constants).
 *
 * Up next sizes a session by it, the start popover opens on the block the
 * reader actually runs on that course, and the finish sheet sets this
 * session beside the usual one.
 *
 * It reads the whole term, including the part recorded before any of this
 * existed. That matters more than it sounds. A sitting only carries a chain
 * of blocks and breaks if it was timed in continuous mode; a sitting from
 * before that, and one reported through the connector, carries a duration
 * and nothing else. Reading only the chains would have meant a student with
 * a term behind them opening this and seeing a column of dashes, which is
 * the app claiming to know nothing about somebody it has watched all
 * semester.
 *
 * So a sitting with no chain is read as what the record actually says it
 * was: one unbroken stretch, and only when no rest was reported against it,
 * because rest without a chain means the stretch was broken in a way nobody
 * wrote down. Those stand in for blocks only where there are too few real
 * ones to speak, and `blocksFrom` says which happened, so a coarse reading
 * is never passed off as a measured one.
 */

export interface Stat {
  /** How many the median is drawn from. Zero means nothing to say. */
  n: number;
  median: number;
  /** Upper quartile, for "a good one" rather than "a usual one". */
  upper: number;
}

/**
 * Where a block reading came from. `timed` is the chain of a continuous
 * sitting, which is a measurement. `sittings` is whole sittings that carry
 * no chain, read as the single stretch the record says they were, which is
 * a coarser thing and is labelled as one wherever it is shown.
 */
export type BlockSource = 'timed' | 'sittings' | null;

export interface CourseHabit {
  courseId: string;
  /** Focus block lengths, in seconds. See `blocksFrom` for where they came from. */
  blocks: Stat;
  blocksFrom: BlockSource;
  /** Whole sittings, in seconds. */
  sittings: Stat;
  /** Pages an hour, from readings finished with time logged against them. */
  pagesPerHour: number | null;
}

export interface Habits {
  /** Whole sittings, every course. */
  sittings: Stat;
  /** Focus blocks, every course. See `blocksFrom` for where they came from. */
  blocks: Stat;
  blocksFrom: BlockSource;
  /** Next Mark's reach for this reader, in seconds. */
  reach: number;
  /** Whether `reach` is the reader's own or the shipped default. */
  reachIsOwn: boolean;
  /** Focus seconds by local hour of day. */
  hours: number[];
  /**
   * Sittings the timer placed on the clock (the only ones that know when in
   * the day they happened), which is what a usual stop is read from.
   */
  placedSittings: number;
  byCourse: Map<string, CourseHabit>;
}

const EMPTY_STAT: Stat = { n: 0, median: 0, upper: 0 };

function stat(values: number[]): Stat {
  if (values.length === 0) return EMPTY_STAT;
  const sorted = [...values].sort((a, b) => a - b);
  return { n: sorted.length, median: quantile(sorted, 0.5), upper: quantile(sorted, 0.75) };
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}


/**
 * When a sitting happened, as a moment on the local clock, or null when the
 * app cannot honestly say.
 *
 * A timed sitting carries the start of its first block. A sitting logged by
 * hand only carries when it was logged, which is fine if it was logged the
 * same day (the middle of the sitting is put a little before that) and
 * useless if it was logged three days later. The hourly picture is built
 * only from sittings the app can place.
 */
function placeSitting(session: Session): Date | null {
  // Only a sitting the timer watched knows when it happened. One logged
  // after the fact used to be placed half its length before it was saved,
  // and people log at night, so every one of them leaned the clock toward
  // evening and made its reader a night owl.
  const first = session.segments?.find((s) => s.kind === 'focus');
  if (!first) return null;
  const at = new Date(first.startedAt);
  return Number.isNaN(at.getTime()) ? null : at;
}

function focusBlocks(segments: SessionSegment[] | undefined): SessionSegment[] {
  return (segments ?? []).filter((s) => s.kind === 'focus');
}

export function readHabits(courses: Course[], sessions: Session[], tasks: Task[]): Habits {
  const known = new Set(courses.map((c) => c.id));
  // A sitting closed for the reader (held after no input, recovered, cut at
  // a ceiling) is not a length they chose, and one of them would move every
  // median here: "your ECON sittings run about 180 minutes".
  // Nor is a sitting over four hours, however it ended: one of those is a
  // forgotten timer more often than a real afternoon.
  const logged = sessions.filter(
    (s) =>
      isLoggableDuration(s.durationSeconds) &&
      known.has(s.courseId) &&
      !s.recovery &&
      s.durationSeconds <= LONG_SITTING_SECONDS,
  );

  const hours = new Array<number>(24).fill(0);

  const allSittings: number[] = [];
  const allBlocks: number[] = [];
  /** Chainless sittings read as one stretch, kept apart from measured blocks. */
  const flatBlocks: number[] = [];

  const courseSittings = new Map<string, number[]>();
  const courseBlocks = new Map<string, number[]>();
  const courseFlatBlocks = new Map<string, number[]>();

  const bucket = <T,>(map: Map<string, T[]>, key: string): T[] => {
    let list = map.get(key);
    if (!list) {
      list = [];
      map.set(key, list);
    }
    return list;
  };

  let placedSittings = 0;

  for (const session of logged) {
    allSittings.push(session.durationSeconds);
    bucket(courseSittings, session.courseId).push(session.durationSeconds);

    const blocks = focusBlocks(session.segments);
    if (blocks.length === 0) {
      // No chain. The record still says what this sitting was, as long as it
      // does not also report rest: one unbroken stretch of the length logged.
      // Rest with no chain means it was broken somewhere nobody wrote down,
      // and a broken stretch is not a block.
      if (!session.breakSeconds) {
        flatBlocks.push(session.durationSeconds);
        bucket(courseFlatBlocks, session.courseId).push(session.durationSeconds);
      }
    }
    for (const block of blocks) {
      allBlocks.push(block.seconds);
      bucket(courseBlocks, session.courseId).push(block.seconds);
    }

    const at = placeSitting(session);
    if (at) {
      placedSittings += 1;
      // Spread the sitting across the hours it ran through, so a two hour
      // evening is an evening and not a spike at the minute it began.
      let remaining = session.durationSeconds;
      const cursor = new Date(at);
      while (remaining > 0) {
        const untilNextHour = 3600 - (cursor.getMinutes() * 60 + cursor.getSeconds());
        const slice = Math.min(remaining, untilNextHour);
        hours[cursor.getHours()] += slice;
        remaining -= slice;
        cursor.setTime(cursor.getTime() + slice * 1000);
      }
    }
  }

  // Reading pace per course: each worked reading's own pages over its own
  // logged time, and the median of those, the same pairs and bounds the
  // Today backlog reads (readingPairs in lib/derive.ts). A pooled ratio let
  // one 200-page tick with five minutes on it read as 2,400 pages an hour.
  const pagesByCourse = new Map<string, ReadingPair[]>();
  for (const pair of readingPairs(tasks, logged)) {
    if (!known.has(pair.courseId)) continue;
    bucket(pagesByCourse, pair.courseId).push(pair);
  }

  const sittings = stat(allSittings);

  /**
   * Measured blocks where there are enough of them, and chainless sittings
   * folded in only where there are not. A reader with a term of continuous
   * sittings gets the real reading untouched; one whose history predates
   * continuous mode gets a coarse reading rather than nothing, and is told
   * which it is.
   */
  const chooseBlocks = (timed: number[], flat: number[]): { blocks: Stat; from: BlockSource } => {
    if (timed.length >= HABIT_MIN_BLOCKS) return { blocks: stat(timed), from: 'timed' };
    const both = [...timed, ...flat];
    if (both.length === 0) return { blocks: EMPTY_STAT, from: null };
    return { blocks: stat(both), from: 'sittings' };
  };

  const overall = chooseBlocks(allBlocks, flatBlocks);

  const byCourse = new Map<string, CourseHabit>();
  for (const course of courses) {
    const pace = pagesByCourse.get(course.id);
    const mine = chooseBlocks(
      courseBlocks.get(course.id) ?? [],
      courseFlatBlocks.get(course.id) ?? [],
    );
    byCourse.set(course.id, {
      courseId: course.id,
      blocks: mine.blocks,
      blocksFrom: mine.from,
      sittings: stat(courseSittings.get(course.id) ?? []),
      pagesPerHour: pace && pace.length >= 2 ? medianPace(pace) : null,
    });
  }

  const reachIsOwn = sittings.n >= HABIT_MIN_SITTINGS;
  const reach = reachIsOwn
    ? Math.min(REACH_MAX_SECONDS, Math.max(REACH_MIN_SECONDS, sittings.upper))
    : REACHABLE_SECONDS;

  return {
    sittings,
    blocks: overall.blocks,
    blocksFrom: overall.from,
    reach,
    reachIsOwn,
    hours,
    placedSittings,
    byCourse,
  };
}

/** Whether a stat has enough behind it to be stated as a habit. */
export function settled(s: Stat, min = HABIT_MIN_SITTINGS): boolean {
  return s.n >= min;
}

/**
 * How many hours after the start of the reader's day their studying usually
 * stops: the end of the hour by which nine tenths of their placed focus is
 * done (USUAL_STOP_SHARE), counted round the clock from the hour their day
 * ends at. 23 for someone whose day ends at midnight and whose evenings are
 * done by eleven; 22 for the same evenings with the day ending at 1am, since
 * the count starts an hour later. A result of 24 is the whole day, which is
 * the same as having no usual stop at all.
 *
 * Counting from the day's own start is what makes a night owl read right. A
 * reader who works 10pm to 1am with the day ending at 4 has their evening
 * end at 1am, the hour after midnight, not at 11pm because the hours after
 * midnight happen to be small numbers.
 *
 * Null until the timer has placed enough sittings to say (the same
 * HABIT_MIN_SITTINGS every habit waits for), because a sitting logged after
 * the fact does not know when it happened, and one evening is not a usual
 * stop. Up next reads it to size a session so it ends before the evening
 * does; it never decides what comes up.
 */
export function usualStopOffset(hours: number[], placedSittings: number, dayEndingHour: number): number | null {
  if (placedSittings < HABIT_MIN_SITTINGS) return null;
  const total = hours.reduce((a, b) => a + (Number.isFinite(b) && b > 0 ? b : 0), 0);
  if (total <= 0) return null;
  const start = ((Math.floor(dayEndingHour) % 24) + 24) % 24;
  // A hair under the share, so nine evenings in ten is nine tenths however
  // the multiplication rounds. The values are seconds; a millionth of one is
  // nothing anybody studied.
  const enough = USUAL_STOP_SHARE * total - 1e-6;
  let sum = 0;
  for (let i = 0; i < 24; i++) {
    const v = hours[(start + i) % 24];
    sum += Number.isFinite(v) && v > 0 ? v : 0;
    if (sum >= enough) return i + 1;
  }
  return 24;
}

/** "9pm", "noon", "7am". */
export function hourLabel(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return 'midnight';
  if (h === 12) return 'noon';
  return h < 12 ? `${h}am` : `${h - 12}pm`;
}

/** Minutes, rounded to the nearest five, as a plain number. */
export function roughMinutes(seconds: number): number {
  return Math.max(5, Math.round(seconds / 300) * 5);
}

export { HABIT_MIN_BLOCKS };
