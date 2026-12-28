import type { Course, Session, Task } from './data';
import { clampSessionSeconds, isLoggableDuration } from './session-safety';
import { addDays, daysBetween, logicalDateOf, mondayOf } from './utils';
import { DAY_ENDING_HOUR_MAX } from './student-day';

/**
 * What the Stats page reads: this week beside last week, the hours on each
 * course, the weeks of the semester one at a time, and when in the week the
 * work happens. Every reading is made from the saved sessions and nothing is
 * stored, so the page can never disagree with the list of sessions under it.
 */

export interface Window {
  /** First day, inclusive, ISO. */
  from: string;
  /** Last day, inclusive, ISO. */
  to: string;
}

export function daysIn(window: Window): number {
  return daysBetween(window.from, window.to) + 1;
}

function inWindow(iso: string, window: Window): boolean {
  return iso >= window.from && iso <= window.to;
}

function logged(sessions: Session[]): Session[] {
  return sessions.filter((s) => isLoggableDuration(s.durationSeconds));
}

/** Monday is 0. */
function weekdayOf(iso: string): number {
  return (new Date(iso + 'T12:00:00').getDay() + 6) % 7;
}

/**
 * This week so far, and last week by the same day, since a Wednesday set
 * against a whole week would always look behind.
 */
export function weekWindows(today: string): { now: Window; before: Window } {
  const monday = mondayOf(today);
  return {
    now: { from: monday, to: today },
    before: { from: addDays(monday, -7), to: addDays(today, -7) },
  };
}

/** Where the semester starts for this page: its first day, or the first session saved. */
export function termStartOf(sessions: Session[], semesterStart: string | null | undefined): string | null {
  if (semesterStart) return semesterStart;
  let first: string | null = null;
  for (const s of logged(sessions)) if (!first || s.date < first) first = s.date;
  return first;
}

/** The semester so far. */
export function termWindow(termStart: string | null, today: string): Window {
  return { from: termStart && termStart <= today ? termStart : today, to: today };
}

/* ------------------------------------------------------------------ */
/* This week and last week                                              */
/* ------------------------------------------------------------------ */

export interface WeekPace {
  /** Running totals, Monday first, seven of them. */
  thisWeek: number[];
  lastWeek: number[];
  /** Monday is 0. */
  todayIndex: number;
}

export function readPace(sessions: Session[], today: string): WeekPace {
  const monday = mondayOf(today);
  const running = (from: string): number[] => {
    const days = new Array<number>(7).fill(0);
    for (const s of logged(sessions)) {
      if (mondayOf(s.date) === from) days[weekdayOf(s.date)] += clampSessionSeconds(s.durationSeconds);
    }
    let sum = 0;
    return days.map((seconds) => (sum += seconds));
  };
  return { thisWeek: running(monday), lastWeek: running(addDays(monday, -7)), todayIndex: weekdayOf(today) };
}

export interface SpanFigures {
  /** Distinct days with time on them. */
  days: number;
  sittings: number;
  /** Tasks finished. A skipped one is off the list, not finished. */
  tasksDone: number;
}

export function readSpan(sessions: Session[], tasks: Task[], window: Window): SpanFigures {
  const rows = logged(sessions).filter((s) => inWindow(s.date, window));
  return {
    days: new Set(rows.map((s) => s.date)).size,
    sittings: rows.length,
    tasksDone: tasks.filter((t) => {
      const day = finishedOn(t);
      return day !== null && inWindow(day, window);
    }).length,
  };
}

/** The day a task was finished on, in the reader's days, or null if it was not. */
function finishedOn(task: Task): string | null {
  if (!task.completed || !task.completedAt || task.completedVia === 'skip') return null;
  return logicalDateOf(new Date(task.completedAt));
}

/* ------------------------------------------------------------------ */
/* The semester, a week at a time                                       */
/* ------------------------------------------------------------------ */

export interface TermWeek {
  /** Monday, ISO. */
  start: string;
  /** Week of the semester, counted from one. Null after its last week. */
  n: number | null;
  seconds: number;
  byCourse: Map<string, number>;
  /** Seconds by day, Monday first. */
  byDay: number[];
  /** Distinct days with time on them. */
  days: number;
  tasksDone: number;
  current: boolean;
}

/**
 * Every week from the first one with a session in it up to this one, oldest
 * first. The weeks before the first session are left out, since a student
 * who joined in week nine did not have eight empty weeks. A semester that is
 * over stops at its last week, or the last one with a session: the weeks of
 * the break after it are not empty weeks of the semester.
 */
export function readTermWeeks(
  sessions: Session[],
  tasks: Task[],
  termStart: string | null,
  termEnd: string | null,
  today: string,
): TermWeek[] {
  const thisMonday = mondayOf(today);
  const firstMonday = termStart && termStart <= today ? mondayOf(termStart) : thisMonday;
  const endMonday = termEnd ? mondayOf(termEnd) : null;
  const rows = logged(sessions).filter((s) => {
    const monday = mondayOf(s.date);
    return monday >= firstMonday && monday <= thisMonday;
  });
  if (rows.length === 0) return [];
  const mondays = rows.map((s) => mondayOf(s.date)).sort();
  const last =
    endMonday && endMonday < thisMonday
      ? [endMonday, mondays[mondays.length - 1]].sort()[1]
      : thisMonday;

  const weeks: TermWeek[] = [];
  const index = new Map<string, TermWeek>();
  for (let monday = firstMonday, n = 1; monday <= last; monday = addDays(monday, 7), n++) {
    if (monday < mondays[0]) continue;
    const week: TermWeek = {
      start: monday,
      n: endMonday !== null && monday > endMonday ? null : n,
      seconds: 0,
      byCourse: new Map(),
      byDay: new Array(7).fill(0),
      days: 0,
      tasksDone: 0,
      current: monday === thisMonday,
    };
    weeks.push(week);
    index.set(monday, week);
  }

  for (const s of rows) {
    const week = index.get(mondayOf(s.date));
    if (!week) continue;
    const seconds = clampSessionSeconds(s.durationSeconds);
    week.seconds += seconds;
    week.byCourse.set(s.courseId, (week.byCourse.get(s.courseId) ?? 0) + seconds);
    week.byDay[weekdayOf(s.date)] += seconds;
  }
  for (const week of weeks) week.days = week.byDay.filter((v) => v > 0).length;
  for (const t of tasks) {
    const day = finishedOn(t);
    const week = day ? index.get(mondayOf(day)) : undefined;
    if (week) week.tasksDone += 1;
  }
  return weeks;
}

/* ------------------------------------------------------------------ */
/* Course against course                                                */
/* ------------------------------------------------------------------ */

export interface CourseStanding {
  course: Course;
  seconds: number;
  sittings: number;
  lastStudied: string | null;
}

export function readStandings(courses: Course[], sessions: Session[], window: Window): CourseStanding[] {
  const rows = logged(sessions);
  return courses.map((course) => {
    const mine = rows.filter((s) => s.courseId === course.id);
    const inside = mine.filter((s) => inWindow(s.date, window));
    return {
      course,
      seconds: inside.reduce((sum, s) => sum + clampSessionSeconds(s.durationSeconds), 0),
      sittings: inside.length,
      lastStudied: mine.reduce<string | null>((max, s) => (!max || s.date > max ? s.date : max), null),
    };
  });
}

/* ------------------------------------------------------------------ */
/* The week and the day, together                                       */
/* ------------------------------------------------------------------ */

/**
 * Timed sessions needed before the page says when this reader studies. Two
 * evenings drawn on a week of 168 hours is an empty chart, not an answer.
 */
export const RHYTHM_MIN_SESSIONS = 5;

export interface Rhythm {
  /**
   * Focus seconds by the reader's weekday (Monday first) and hour. Column 0
   * is the hour their day starts at, so a night reads left to right without
   * breaking at midnight.
   */
  grid: number[][];
  /** The wall-clock hour column 0 stands for: 0, or the day-end cutoff. */
  startHour: number;
  /** Timed sittings placed on the grid. */
  placed: number;
  /** Every sitting's seconds by weekday, Monday first, placed or not. */
  byWeekday: number[];
  /** The fullest cell, if the grid holds anything. `hour` is the wall-clock hour. */
  peak: { day: number; hour: number; seconds: number } | null;
}

/**
 * When in the week the work lands: a row per weekday, a column per hour.
 *
 * Only a sitting the timer ran knows when it happened, from its blocks, so
 * only those are placed on the grid, each block spread across the hours it
 * actually ran through. Every sitting counts toward its weekday, since the
 * date is known for all of them.
 *
 * Rows are the reader's days, not the calendar's. With a day that ends at
 * 8am, three in the morning after Sunday is still Sunday, the same as every
 * other count in the app; it used to land on Monday's row and make Monday
 * the fullest day of somebody who studies on Sunday nights.
 */
export function readRhythm(sessions: Session[], window: Window, cutoff = 0): Rhythm {
  const startHour = Math.max(0, Math.min(DAY_ENDING_HOUR_MAX, Math.round(cutoff)));
  const shift = startHour * 3_600_000;
  const grid = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  const byWeekday = new Array<number>(7).fill(0);
  let placed = 0;
  for (const s of logged(sessions)) {
    if (!inWindow(s.date, window)) continue;
    byWeekday[weekdayOf(s.date)] += clampSessionSeconds(s.durationSeconds);
    const blocks = (s.segments ?? []).filter((seg) => seg.kind === 'focus' && seg.seconds > 0);
    if (blocks.length === 0 || s.recovery) continue;
    let any = false;
    for (const block of blocks) {
      const start = new Date(block.startedAt);
      if (Number.isNaN(start.getTime())) continue;
      let at = start.getTime();
      let left = Math.min(block.seconds, 12 * 3600);
      while (left > 0) {
        const wall = new Date(at);
        const toNextHour = 3600 - (wall.getMinutes() * 60 + wall.getSeconds());
        const take = Math.min(left, toNextHour);
        // The same instant, pulled back into the reader's day.
        const day = new Date(at - shift);
        grid[(day.getDay() + 6) % 7][day.getHours()] += take;
        left -= take;
        at += take * 1000;
        any = true;
      }
    }
    if (any) placed += 1;
  }

  let peak: Rhythm['peak'] = null;
  for (let day = 0; day < 7; day++) {
    for (let col = 0; col < 24; col++) {
      const seconds = grid[day][col];
      if (seconds > 0 && (!peak || seconds > peak.seconds)) {
        peak = { day, hour: (col + startHour) % 24, seconds };
      }
    }
  }
  return { grid, startHour, placed, byWeekday, peak };
}
