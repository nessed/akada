import type { Course, Session } from './data';
import { isLoggableDuration } from './session-safety';
import { weekOf } from './student-day';

/**
 * The sentence the "logged" notice adds when a session is the one that meets
 * a goal: the week's if it met both, else the day's. Null the rest of the
 * time, including once a goal is already met.
 */
export function goalLine({
  sessions,
  added,
  courses,
  dailyGoalHours,
  today,
}: {
  /** The record before the session was logged. */
  sessions: Session[];
  added: Session;
  courses: Course[];
  /** Zero when the day has no goal, as between terms. */
  dailyGoalHours: number;
  today: string;
}): string | null {
  if (sessions.some((s) => s.id === added.id) || added.date > today) return null;
  const meets = (goalHours: number, from: string, to: string) => {
    if (goalHours <= 0 || added.date < from || added.date > to) return false;
    const before = sessions
      .filter((s) => s.date >= from && s.date <= to && isLoggableDuration(s.durationSeconds))
      .reduce((sum, s) => sum + s.durationSeconds, 0);
    const goal = goalHours * 3600;
    return before < goal && before + added.durationSeconds >= goal;
  };
  const week = weekOf(today);
  const weekGoal = courses.reduce((sum, c) => sum + (c.weeklyGoalHours || 0), 0);
  if (dailyGoalHours > 0 && meets(weekGoal, week.from, week.to)) {
    return `That meets this week’s goal of ${weekGoal}h.`;
  }
  if (meets(dailyGoalHours, today, today)) return `That meets today’s goal of ${dailyGoalHours}h.`;
  return null;
}
