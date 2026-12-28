import type { Task, WeakPoint } from '@/lib/data/types';
import { daysBetween } from '@/lib/utils';

/**
 * Weak points: what a student keeps getting wrong in a course, one row per
 * distinct confusion. The assistant writes them after marking a quiz; the
 * same confusion found again counts against the row already there instead of
 * adding a second one. The rules for "the same", and for the order they are
 * read back in, live here so the connector and the app agree on both.
 */

export const WEAK_POINT_SUMMARY_MAX = 300;
export const WEAK_POINT_CONFUSION_MAX = 200;
export const WEAK_POINT_REF_MAX = 40;

/** Lowercase words only, so "Core values vs. objectives!" and "core values vs objectives" read alike. */
export function normalizeWeakText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * A confusion names two things mixed up, and which one is said first doesn't
 * change what it is: "objectives vs core values" is "core values vs objectives".
 */
export function confusionKey(confusion: string): string {
  const sides = confusion
    .split(/\s+(?:vs\.?|versus)\s+|\s*\/\s*/i)
    .map(normalizeWeakText)
    .filter(Boolean);
  if (sides.length < 2) return normalizeWeakText(confusion);
  return sides.sort().join(' vs ');
}

function words(text: string): Set<string> {
  return new Set(normalizeWeakText(text).split(' ').filter(Boolean));
}

/**
 * Two summaries are the same weak point when they say the same thing in
 * nearly the same words: equal once normalised, or sharing nearly every word
 * when both are long enough for that to mean something. Short ones have to
 * match outright, since "sign error" and "unit error" share half their words
 * and are different mistakes.
 */
export function nearlySameSummary(a: string, b: string): boolean {
  const na = normalizeWeakText(a);
  const nb = normalizeWeakText(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const wa = words(a);
  const wb = words(b);
  if (wa.size < 4 || wb.size < 4) return false;
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared++;
  return shared / (wa.size + wb.size - shared) >= 0.8;
}

type Comparable = Pick<WeakPoint, 'summary' | 'confusion'>;

/**
 * The row an incoming weak point belongs to, if the course has one: the same
 * confusion first, then a near-identical summary. Fixed rows count, so a
 * confusion that comes back after being fixed reopens where it was.
 */
export function findSameWeakPoint<T extends Comparable>(existing: T[], item: Comparable): T | undefined {
  const key = item.confusion.trim() ? confusionKey(item.confusion) : '';
  if (key) {
    const byConfusion = existing.find((row) => row.confusion.trim() && confusionKey(row.confusion) === key);
    if (byConfusion) return byConfusion;
  }
  return existing.find((row) => nearlySameSummary(row.summary, item.summary));
}

/** How many weak points a course shows, and asks to be quizzed on, before the rest. */
export const WORST = 5;

/**
 * Worst first: most often missed, then most recently. So one seen once, long
 * ago, is at the very bottom.
 */
export function rankWeakPoints<T extends Pick<WeakPoint, 'timesMissed' | 'lastSeenAt'>>(list: T[]): T[] {
  return [...list].sort((a, b) => b.timesMissed - a.timesMissed || b.lastSeenAt.localeCompare(a.lastSeenAt));
}

/** Whether a row sits in a section or under it: "1" takes "1.3", "1.3" takes "1.3.2". */
export function inSection(rowSection: string, wanted: string): boolean {
  const row = rowSection.trim().toLowerCase();
  const want = wanted.trim().toLowerCase();
  return row === want || row.startsWith(`${want}.`);
}

/** The nearest unfinished exam in each course from today to `days` from now, nearest first. */
export function examsWithin<T extends Pick<Task, 'courseId' | 'kind' | 'completed' | 'dueDate'>>(tasks: T[], today: string, days = 7): { exam: T; days: number }[] {
  const nearest = new Map<string, T>();
  for (const task of tasks) {
    if (task.kind !== 'exam' || task.completed || !task.dueDate) continue;
    const away = daysBetween(today, task.dueDate);
    if (away < 0 || away > days) continue;
    const seen = nearest.get(task.courseId);
    if (!seen || (task.dueDate as string) < (seen.dueDate as string)) nearest.set(task.courseId, task);
  }
  return [...nearest.values()]
    .map((exam) => ({ exam, days: daysBetween(today, exam.dueDate as string) }))
    .sort((a, b) => a.days - b.days);
}

/**
 * The courses with something open, in the order Today shows them: an exam
 * inside a week first, nearest first, then the course with the most open.
 * `open` is open weak points only.
 */
export function weakPointCourses<
  W extends Pick<WeakPoint, 'courseId'>,
  T extends Pick<Task, 'courseId' | 'kind' | 'completed' | 'dueDate'>,
>(open: W[], tasks: T[], today: string): { courseId: string; exam: T | null; days: number | null; points: W[] }[] {
  const byCourse = new Map<string, W[]>();
  for (const w of open) byCourse.set(w.courseId, [...(byCourse.get(w.courseId) ?? []), w]);
  const exams = new Map(examsWithin(tasks, today).map((e) => [e.exam.courseId, e]));
  return [...byCourse]
    .map(([courseId, points]) => ({
      courseId,
      exam: exams.get(courseId)?.exam ?? null,
      days: exams.get(courseId)?.days ?? null,
      points,
    }))
    .sort((a, b) => (a.days ?? Infinity) - (b.days ?? Infinity) || b.points.length - a.points.length);
}
