import type { Course, Session, Task } from '../data';
import { isoDate, startOfWeek } from '../utils';
import { readCredit, type DayCredit } from './credit';
import { readHabits, type Habits } from './habits';
import { readNextMark, type MarkKind, type NextMarkReading } from './next-mark';
import { marksToday, readPages, type CoursePages } from './pages';
import { readRuns, type RunReading } from './runs';

/**
 * The progression layer, read in one pass.
 *
 * Everything here is derived from courses, sessions and tasks at read time.
 * Nothing is stored, so there is no state to migrate, nothing to backfill for
 * an account that has been logging all term, and no way for this layer to
 * disagree with Stats about what happened. That property is the reason the
 * old stamps file was safe to replace wholesale, and it is worth keeping.
 *
 * It is also what lets the sitting on the clock be read the same way. The
 * client folds the running timer in as one more session (lib/live-session.ts)
 * and calls this again, so every distance moves while the reader sits, and
 * the difference between the two readings is what the sitting has done so far
 * (./effect.ts). Nothing on the server ever sees the synthetic row.
 *
 * The one thing that accumulates is an accurate picture of the semester.
 * There is nothing to spend and nothing to collect, so faking any of it
 * produces a false picture of your own term, which is worth nothing to the
 * person who faked it. That is the whole integrity model, and it is why
 * nothing in this folder scores anomalies or asks anybody to be honest.
 */

export * from './constants';
export interface Progression {
  ledger: DayCredit[];
  /** Marks and bound pages, by course id. */
  pages: Map<string, CoursePages>;
  runs: RunReading;
  nextMark: NextMarkReading;
  /** How this reader studies, from their own rows. See habits.ts. */
  habits: Habits;
  today: string;
}

export interface ProgressionOptions {
  /**
   * What the device has learned about which lines this reader follows.
   * Client-only, so it is handed in rather than read here; the server reads
   * nothing of the kind and gets the hand written ranking.
   */
  bias?: Partial<Record<MarkKind, number>>;
}

export function readProgression(
  courses: Course[],
  sessions: Session[],
  tasks: Task[],
  today = isoDate(),
  options: ProgressionOptions = {},
): Progression {
  const ledger = readCredit(courses, sessions, tasks);
  const pages = readPages(courses, ledger, today);
  const runs = readRuns(courses, ledger, today);
  const habits = readHabits(courses, sessions, tasks);

  const lastActive = [...ledger].reverse().find((d) => d.rawTotal > 0)?.iso ?? null;
  const quietDays = lastActive ? daysApart(lastActive, today) : 0;

  const nextMark = readNextMark({
    courses,
    tasks,
    ledger,
    pages,
    today,
    weekStart: isoDate(startOfWeek(new Date(today + 'T12:00:00'))),
    markedToday: marksToday(pages),
    returning: quietDays >= 4,
    thisWeek: runs.thisWeek,
    runCurrent: runs.current,
    reach: habits.reach,
    bias: options.bias ?? {},
  });

  return {
    ledger,
    pages,
    runs,
    nextMark,
    habits,
    today,
  };
}

function daysApart(a: string, b: string): number {
  return Math.round(
    (new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) / 86_400_000,
  );
}
