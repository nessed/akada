'use client';

import { useMemo } from 'react';
import type { Course, Session, Task } from './data';
import { useCourses, useSessions, useTasks } from './data-hooks';
import { readHabits, type Habits } from './progression/habits';

/* The last reading for the last three lists, compared by identity. A page
   mounts a start popover for each list it draws and the log sheet beside
   them, all over the same SWR lists, so the semester is read once. */
let last: { key: readonly unknown[]; habits: Habits } | null = null;

function shared(courses: Course[], sessions: Session[], tasks: Task[]): Habits {
  const key = [courses, sessions, tasks];
  if (!last || key.some((part, i) => part !== last?.key[i])) {
    last = { key, habits: readHabits(courses, sessions, tasks) };
  }
  return last.habits;
}

/**
 * How this reader usually studies, from the sessions already saved: the
 * usual block a start popover opens on, and the usual session the finish
 * sheet sets beside this one. Null until all three lists are in.
 */
export function useHabits(): Habits | null {
  const { courses, isLoading: coursesLoading } = useCourses();
  const { sessions, isLoading: sessionsLoading } = useSessions();
  const { tasks, isLoading: tasksLoading } = useTasks();
  const loading = coursesLoading || sessionsLoading || tasksLoading;
  return useMemo(
    () => (loading ? null : shared(courses, sessions, tasks)),
    [loading, courses, sessions, tasks],
  );
}
