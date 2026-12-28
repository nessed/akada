'use client';

import useSWR from 'swr';
import type { Course, DataProvider } from './data';
import { db } from './data';
import { useCourses } from './data-hooks';

/** A course by its id, in whichever term it belongs to, or null if it is in none. */
export async function findCourseInAnyTerm(
  id: string,
  from: Pick<DataProvider, 'getSemesters' | 'getCoursesForSemester'> = db,
): Promise<Course | null> {
  const terms = await from.getSemesters();
  const lists = await Promise.all(terms.map((term) => from.getCoursesForSemester(term.id)));
  return lists.flat().find((course) => course.id === id) ?? null;
}

/**
 * The course a running or unsaved sitting is for.
 *
 * The course list holds the current term only, so a sitting begun before a new
 * term was started is for a course that is not in it. That is not a deleted
 * course: taking it for one threw the hours away. `gone` is only true once
 * every term has been read and none of them has it; a read that failed says
 * nothing either way.
 */
export function useSittingCourse(courseId: string | null): {
  course: Course | null;
  gone: boolean;
  /** It belongs to a term other than the current one. */
  otherTerm: boolean;
} {
  const { courses, isLoading } = useCourses();
  const here = courseId ? courses.find((course) => course.id === courseId) ?? null : null;
  const { data, isLoading: searching, error } = useSWR(
    courseId && !isLoading && !here ? ['sitting-course', courseId] : null,
    ([, id]: [string, string]) => findCourseInAnyTerm(id),
    { revalidateOnFocus: false, keepPreviousData: false },
  );
  return {
    course: here ?? data ?? null,
    gone: !here && data === null && !searching && !error,
    otherTerm: !here && Boolean(data),
  };
}
