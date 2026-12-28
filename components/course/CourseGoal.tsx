'use client';

import { useEffect, useRef, useState } from 'react';
import WeeklyGoalSlider from '@/components/WeeklyGoalSlider';
import type { Course } from '@/lib/data';
import { clampWeeklyGoalHours } from '@/lib/planner-safety';

interface Props {
  course: Course;
  /** Commits a new weekly goal. Called once the slider settles, not per tick. */
  onGoalChange: (hours: number) => void;
}

/** The credit-hour convention the rest of the app reads a goal against. */
function defaultGoal(credits?: number | null) {
  return typeof credits === 'number' && credits > 0 ? credits * 2 : 8;
}

/**
 * The course's weekly goal, adjustable on its own page. The hours against it
 * are the first figure in the strip at the top; this used to print them a
 * second time in 46px under the task list.
 */
export default function CourseGoal({ course, onGoalChange }: Props) {
  const storedGoal =
    Number.isFinite(course.weeklyGoalHours) && course.weeklyGoalHours > 0
      ? course.weeklyGoalHours
      : defaultGoal(course.credits);

  const [goal, setGoal] = useState(storedGoal);
  const touched = useRef(false);

  // A goal changed elsewhere (Settings, another tab) should still be what
  // this slider reads, as long as the reader is not mid-drag.
  useEffect(() => {
    if (!touched.current) setGoal(storedGoal);
  }, [storedGoal]);

  // The slider fires on every pixel; the write waits for the hand to stop.
  useEffect(() => {
    if (!touched.current || goal === storedGoal) return;
    const id = window.setTimeout(() => onGoalChange(goal), 500);
    return () => window.clearTimeout(id);
  }, [goal, storedGoal, onGoalChange]);

  return (
    <section>
      <p className="eyebrow m-0 mb-2">Weekly goal</p>
      <WeeklyGoalSlider
        value={goal}
        credits={course.credits}
        label={`Weekly study goal for ${course.code}`}
        onChange={(hours) => {
          touched.current = true;
          setGoal(clampWeeklyGoalHours(hours));
        }}
      />
    </section>
  );
}
