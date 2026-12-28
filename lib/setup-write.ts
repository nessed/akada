import { db, type Course, type NewSemesterInput } from './data';
import { addCourseOptimistic, createSemesterOptimistic } from './data-hooks';
import { cleanCourseCode } from './planner-safety';

/**
 * Writes a term and its courses, leaving out whatever is already there.
 *
 * Setup is a run of separate writes, so a dropped connection can stop it half
 * way. What was saved is read back rather than remembered: a second try, on
 * this page or after a refresh, then finishes the same term instead of
 * starting another one beside it. `term` is null when the courses are for the
 * term already under way.
 */
export async function writeTermAndCourses(
  term: NewSemesterInput | null,
  courses: Array<Omit<Course, 'id' | 'createdAt'>>,
): Promise<void> {
  const started = term
    ? (await db.getSemesters()).some(
        (s) => s.isActive && s.startDate === term.startDate && s.endDate === term.endDate,
      )
    : true;
  // The term has to exist and be active before any course is added: a course
  // attaches to whichever term is active when it is written.
  if (term && !started) await createSemesterOptimistic(term);
  const saved = new Set(started ? (await db.getCourses()).map((c) => c.code) : []);
  for (const course of courses) {
    if (!saved.has(cleanCourseCode(course.code))) await addCourseOptimistic(course);
  }
}
