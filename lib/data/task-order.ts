import type { Task } from './types';

/** By date, undated last, and what counts for more first within a day. */
export function compareByDate(a: Task, b: Task): number {
  const due = (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
  if (due !== 0) return due;
  const weight = (b.weight ?? 0) - (a.weight ?? 0);
  if (weight !== 0) return weight;
  return a.createdAt.localeCompare(b.createdAt);
}

/**
 * The order a course's tasks read in.
 *
 * `position` is a saved order: one arranged by hand while the app had handles
 * for it, or placed by the MCP's reorder_tasks. It is optional on purpose,
 * the way Course.position is: a task nobody has placed, one added since, and
 * every task on a project that has not re-run supabase/schema.sql have none.
 * Those follow the placed ones, by date and then weight.
 */
export function compareTaskOrder(a: Task, b: Task): number {
  const ap = typeof a.position === 'number' ? a.position : Number.MAX_SAFE_INTEGER;
  const bp = typeof b.position === 'number' ? b.position : Number.MAX_SAFE_INTEGER;
  if (ap !== bp) return ap - bp;
  return compareByDate(a, b);
}
