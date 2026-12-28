import type { SupabaseClient } from '@supabase/supabase-js';
import { DELETED_SHAPE, isDeletedKind, stillKept, type DeletedCopy } from '@/lib/deleted-items';

export const NOT_KEPT = 'That is not in the list any more. It may be back already.';
export const COURSE_GONE = 'Its course is no longer in Akada, so it cannot be restored.';

type Failure = { code?: string } | null;
const missing = (error: Failure) => ['PGRST205', '42P01', 'PGRST204', '42703'].includes(error?.code ?? '');

/** Ids travel in the URL, which has a length to keep to. */
const IDS_AT_ONCE = 100;

/**
 * Puts one deleted thing back under the id it had, then drops the copy.
 *
 * Every step can be run again: the row's own id is what stops a second
 * restore making a second one, and the copy goes last, so a restore cut off
 * half way is finished by the next press.
 */
export async function restoreDeleted(supabase: SupabaseClient, uid: string, id: string): Promise<void> {
  const { data, error } = await supabase
    .from('deleted_items')
    .select('*')
    .eq('id', id)
    .eq('user_id', uid)
    .maybeSingle();
  if (error) throw error;
  const copy = data?.saved as DeletedCopy | undefined;
  const kind: unknown = data?.kind;
  if (!copy?.row || !isDeletedKind(kind) || !stillKept(data.deleted_at)) throw new Error(NOT_KEPT);
  const shape = DELETED_SHAPE[kind];

  const isThere = async (table: string, rowId: unknown) => {
    const read = await supabase.from(table).select('id').eq('id', String(rowId)).eq('user_id', uid).maybeSingle();
    if (read.error && !missing(read.error)) throw read.error;
    return Boolean(read.data);
  };

  const row: Record<string, unknown> = { ...copy.row, user_id: uid };
  // The database files it under whatever semester its course is in.
  delete row.semester_id;
  if (shape.needsCourse && !(await isThere('courses', row.course_id))) throw new Error(COURSE_GONE);
  for (const { table, column } of shape.mayPoint) {
    if (row[column] && !(await isThere(table, row[column]))) row[column] = null;
  }

  const put = await supabase.from(shape.table).insert(row);
  if (put.error?.code === '23503') throw new Error(COURSE_GONE);
  // 23505: it is there already, or the timer has since logged the same sitting.
  if (put.error && put.error.code !== '23505') throw put.error;

  if (!put.error || (await isThere(shape.table, row.id))) {
    if (copy.segments?.length) {
      const segments = await supabase
        .from('session_segments')
        .upsert(copy.segments.map((segment) => ({ ...segment, user_id: uid })), { onConflict: 'id', ignoreDuplicates: true });
      if (segments.error) throw segments.error;
    }
    for (const { table, column, ids } of copy.links ?? []) {
      for (let from = 0; from < ids.length; from += IDS_AT_ONCE) {
        const linked = await supabase
          .from(table)
          .update({ [column]: row.id })
          .in('id', ids.slice(from, from + IDS_AT_ONCE))
          .eq('user_id', uid)
          .is(column, null);
        if (linked.error && !missing(linked.error)) throw linked.error;
      }
    }
  }

  const dropped = await supabase.from('deleted_items').delete().eq('id', id).eq('user_id', uid);
  if (dropped.error) throw dropped.error;
}
