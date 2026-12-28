'use client';

import { useCourses, useSessions, useUserSettings } from './data-hooks';
import type { Session } from './data';
import { goalLine } from './goal-line';
import { useTerm } from './use-term';
import { isoDate } from './utils';

/** `goalLine` against the record as it stood when the save was pressed. */
export function useGoalLine(): (added: Session | null) => string | null {
  const { sessions } = useSessions();
  const { courses } = useCourses();
  const { settings } = useUserSettings();
  const { standing } = useTerm();
  return (added) =>
    added
      ? goalLine({
          sessions,
          added,
          courses,
          // The same fallback Today draws its day against.
          dailyGoalHours: standing === 'on' ? (settings?.dailyGoalHours ?? 4) : 0,
          today: isoDate(),
        })
      : null;
}
