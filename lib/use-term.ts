'use client';

import { useMemo } from 'react';
import { useActiveSemester, useTasks } from '@/lib/data-hooks';
import { termPhase, termProgress, termStanding } from '@/lib/terms';
import { isoDate } from '@/lib/utils';

/** The active semester and where today falls in it (see `lib/terms.ts`). */
export function useTerm(today: string = isoDate()) {
  const { semester } = useActiveSemester();
  const { tasks } = useTasks();
  return useMemo(
    () => ({
      semester,
      phase: termPhase(semester, today),
      standing: termStanding(semester, tasks, today),
      progress: termProgress(semester, today),
    }),
    [semester, tasks, today],
  );
}
