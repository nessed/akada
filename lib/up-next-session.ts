import type { WeakPoint } from './data/types';
import { HABIT_MIN_BLOCKS, hourLabel, roughMinutes, settled, usualStopOffset, type Habits } from './progression/habits';
import { shiftDate } from './student-day';
import type { UpNextCandidate } from './up-next';
import { shortCode } from './up-next-copy';
import { rankWeakPoints } from './weak-points';

/**
 * How long Up next's session is, and what it starts with.
 *
 * This module decides the length only. It never reorders: the pick comes from
 * the record and the date (./up-next.ts), and the clock is allowed to touch
 * nothing but the figure on the Start button. That is the line that lets the
 * pick hold still all evening while the session under it shrinks to fit.
 *
 * The length is the reader's own before it is anything else: the median of
 * their blocks on the course once there are enough of them, then of all their
 * blocks, then the length they last started from the popover, then 45. It is
 * shortened for two reasons and no others: an evening that has less than that
 * left in it, and a return after four quiet days, where a short first session is the one that happens.
 * Nothing here knows the daily goal, and nothing here shortens a session for
 * having met it: those would be reward and permission lines, and the session
 * is a plan, not a prize.
 *
 * Pure. `now` comes in as a number, so a test can build the same instants the
 * code does and hold in any time zone.
 */

export const SESSION_FLOOR_MINUTES = 10;
export const USUAL_MIN_MINUTES = 15;
export const USUAL_MAX_MINUTES = 90;
/** The same default the start popover opens on. */
export const DEFAULT_BLOCK_MINUTES = 45;
/** A first session back after RETURNING_QUIET_DAYS: short enough to start. */
export const RETURN_MINUTES = 25;
/** The usual stop only stands while there is this much evening before it. */
const HABIT_STOP_MARGIN_MS = 15 * 60_000;
export { hourLabel };

/**
 * When tonight ends, for sizing. `from: 'habit'` is where this reader's
 * evenings usually stop (usualStopOffset, nine tenths of their placed focus);
 * `from: 'day'` is the end of their day, midnight or the hour they moved it
 * to. `label` is that instant's hour in words ("11pm", "midnight").
 */
export interface Tonight {
  at: number;
  from: 'habit' | 'day';
  label: string;
  minutesLeft: number;
}

/** The local instant `hour` hours into the calendar date `iso`; 24 and past roll into the next day. */
function localHour(iso: string, hour: number): number {
  const d = new Date(`${iso}T00:00:00`);
  d.setHours(hour);
  return d.getTime();
}

/**
 * The end of tonight: the usual stop while there is a quarter of an hour of
 * evening before it, and the end of the day after that, so a reader still at
 * it past their usual eleven is sized to midnight rather than to nothing.
 *
 * The day starts at `today` at the hour it ends (the instant dayStartsAt
 * gives, worked out here from its inputs rather than from storage), and the
 * usual stop is that many wall-clock hours on, set with setHours rather than
 * added as milliseconds, because the hours it was learned from are local
 * clock hours and a daylight-saving night should not move it by one.
 */
export function readTonight(a: { today: string; now: number; dayEndingHour: number; habits: Habits | null }): Tonight {
  const endHour = Number.isFinite(a.dayEndingHour) ? Math.max(0, Math.floor(a.dayEndingHour)) : 0;
  const dayEnd = localHour(shiftDate(a.today, 1), endHour);
  const offset = a.habits ? usualStopOffset(a.habits.hours, a.habits.placedSittings, endHour) : null;
  const habitEnd = offset != null && offset < 24 ? localHour(a.today, endHour + offset) : null;
  const useHabit = habitEnd != null && habitEnd - a.now >= HABIT_STOP_MARGIN_MS;
  const at = useHabit ? (habitEnd as number) : dayEnd;
  return {
    at,
    from: useHabit ? 'habit' : 'day',
    label: hourLabel(new Date(at).getHours()),
    minutesLeft: Math.max(0, Math.floor((at - a.now) / 60_000)),
  };
}

export interface UpNextSession {
  minutes: number;
  /**
   * Why that length. `usual` the reader's own blocks; `last` the length last
   * started, before blocks settle; `return` capped for a first session back;
   * `fits` what the evening has left.
   */
  basis: 'usual' | 'last' | 'return' | 'fits';
  /** "11pm", "midnight": when basis is 'fits' and the session ends by then. */
  stopLabel: string | null;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const floor5 = (n: number) => Math.floor(n / 5) * 5;

/**
 * The session for one candidate.
 *
 * 1. The usual length: the course's settled block median, else the settled
 *    median of every block, else the last length started (45 before any),
 *    rounded to five and held between 15 and 90. The same source the start
 *    popover opens on, so the two do not offer different lengths.
 * 2. A first session back is capped at 25. No copy names the gap.
 * 3. Tonight, when known, caps it at the evening left, to the five below.
 * 4. The shorter of those, never under ten. `fits` when the evening set it.
 *    The stop is named only when the session ends by it: with under ten
 *    minutes left the floor runs past it, and "before midnight" beside a
 *    ten-minute Start would be false. The basis stays `fits`, so no other
 *    reason is claimed either.
 *
 * Nothing here guesses how long the work itself takes, a reading's pages
 * included: the app does not know.
 */
export function sizeSession(
  c: Pick<UpNextCandidate, 'course'>,
  ctx: {
    habits: Habits | null;
    tonight: Tonight | null;
    lastUsedMinutes: number | null;
    returning: boolean;
  },
): UpNextSession {
  const own = ctx.habits?.byCourse.get(c.course.id) ?? null;

  let seconds: number;
  let basis: UpNextSession['basis'];
  if (own && settled(own.blocks, HABIT_MIN_BLOCKS)) {
    seconds = own.blocks.median;
    basis = 'usual';
  } else if (ctx.habits && settled(ctx.habits.blocks, HABIT_MIN_BLOCKS)) {
    seconds = ctx.habits.blocks.median;
    basis = 'usual';
  } else {
    seconds = (ctx.lastUsedMinutes ?? DEFAULT_BLOCK_MINUTES) * 60;
    basis = 'last';
  }
  let usualMin = clamp(roughMinutes(seconds), USUAL_MIN_MINUTES, USUAL_MAX_MINUTES);
  if (ctx.returning) {
    usualMin = Math.min(usualMin, RETURN_MINUTES);
    basis = 'return';
  }

  const fitMin = ctx.tonight ? floor5(ctx.tonight.minutesLeft) : null;
  const fit = fitMin ?? Infinity;
  const minutes = Math.max(SESSION_FLOOR_MINUTES, Math.min(usualMin, fit));
  if (fit < usualMin) basis = 'fits';

  return {
    minutes,
    basis,
    stopLabel: basis === 'fits' && ctx.tonight && minutes <= fit ? ctx.tonight.label : null,
  };
}

/**
 * One line of the plan under the facts. `recall` names the course's cards in
 * today's recall queue (`code` is the course's short code, "MATH", ready for
 * the clause); `weak-point` one thing the reader keeps getting wrong in the
 * course, with where it is and no count.
 */
export type PlanMove =
  | { kind: 'recall'; count: number; code: string }
  | { kind: 'weak-point'; summary: string; where: string | null };

const PLAN_MOVES = 2;

/**
 * What the session starts with, at most two lines, in this order.
 *
 * Recall first, because retrieval is the best supported thing a session can
 * open with and the cards are right below. Then, when the work leads up to an
 * exam, one weak point to go at: the one tied to this task if there is one,
 * else the course's most missed, with its section and page and never how
 * many times, since a miss count beside the exam's name is the anxiety line
 * the design rules out.
 *
 * These shape the session and never the order: the pick is settled before
 * any of them loads, so a recall queue arriving late cannot move it.
 */
export function planFor(
  c: UpNextCandidate,
  ctx: { recallQueue: { courseId: string }[]; weakPoints: WeakPoint[] | null },
): PlanMove[] {
  const moves: PlanMove[] = [];

  const count = ctx.recallQueue.filter((q) => q.courseId === c.course.id).length;
  if (count > 0) moves.push({ kind: 'recall', count, code: shortCode(c.course.code) });

  if (c.piece && ctx.weakPoints) {
    const course = rankWeakPoints(ctx.weakPoints.filter((w) => w.status === 'open' && w.courseId === c.course.id));
    const taskId = c.task?.id ?? null;
    const top = (taskId ? course.find((w) => w.taskId === taskId) : undefined) ?? course[0];
    if (top) {
      const where = [top.section && `§ ${top.section}`, top.pageRef].filter(Boolean).join(', ');
      moves.push({ kind: 'weak-point', summary: top.summary, where: where || null });
    }
  }

  return moves.slice(0, PLAN_MOVES);
}
