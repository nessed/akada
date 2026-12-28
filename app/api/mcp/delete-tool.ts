import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { DELETED_KEPT_DAYS, DELETED_KINDS, DELETED_SHAPE, type DeletedCopy, type DeletedKind } from '@/lib/deleted-items';
import { mcpSupabase, readStudentSettings } from './_shared';
import {
  idParam,
  isMissingTable,
  NO_TERM,
  queryFailed,
  result,
  toolCrashed,
  toolError,
  type AuthenticatedToken,
  type McpSupabaseClient,
  type QueryFailure,
} from './_tool-kit';
import { deleteCourses } from './course-tools';

/**
 * delete_items: the only tool that deletes. All of the ids asked for go, or
 * none do. A copy of each row is saved to deleted_items first, which is what
 * Settings offers to restore for 30 days; a delete whose copy could not be
 * saved does not happen. A project without that table deletes as it always
 * did, and says it is permanent.
 */

const MAX_ITEMS_PER_DELETE = 20;

export const DeleteItemsInput = z.object({
  kind: z.enum([...DELETED_KINDS, 'course']),
  ids: z.array(idParam()).min(1).max(MAX_ITEMS_PER_DELETE),
});

const DELETE_ITEMS_DESCRIPTION =
  'Delete tasks, study sessions, notes, quizzes, weak points or courses the student asked to have removed. One `kind` per call, ids from the matching read. If any id is not theirs, nothing is deleted. Finished work is ticked with complete_tasks instead. The reply says whether the student can still restore it in Akada (Settings, Claude). A course cannot be restored, and goes only while it has no hours or marks in it; after that it is removed in Akada (Settings, Courses).';

/** What each kind is called back, and the read its ids come from. */
const WORDS: Record<DeletedKind, { one: string; many: string; from: string }> = {
  task: { one: 'task', many: 'tasks', from: 'get_tasks' },
  study_session: { one: 'study session', many: 'study sessions', from: 'list_study_sessions' },
  note: { one: 'note', many: 'notes', from: 'list_notes' },
  quiz: { one: 'quiz', many: 'quizzes', from: 'list_quizzes' },
  weak_point: { one: 'weak point', many: 'weak points', from: 'get_weak_points with status "all"' },
};

type Row = Record<string, unknown>;

const minutesOf = (row: Row) => Math.round(Number(row.duration_seconds ?? 0) / 60);

/** 2026-12-20 as "20 Dec", the day it names wherever the server is. */
const dayOf = (date: unknown) =>
  new Date(`${String(date)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** The line Settings shows for it. */
function titleOf(kind: DeletedKind, row: Row): string {
  if (kind === 'study_session') {
    const note = String(row.note ?? '').trim();
    return `${minutesOf(row)} min on ${dayOf(row.date)}${note ? `: ${note}` : ''}`.slice(0, 300);
  }
  return String((kind === 'weak_point' ? row.summary : row.title) ?? '').slice(0, 300);
}

/** What was deleted, as the reply states it. */
function deletedOut(kind: DeletedKind, row: Row, code: string | null) {
  const course = row.course_id ? { id: String(row.course_id), code } : null;
  if (kind === 'task') {
    return { id: String(row.id), title: String(row.title ?? ''), due_date: (row.due_date as string | null) ?? null, completed: Boolean(row.completed), course };
  }
  if (kind === 'study_session') {
    return { id: String(row.id), date: (row.date as string | null) ?? null, duration_minutes: minutesOf(row), note: String(row.note ?? ''), course };
  }
  if (kind === 'weak_point') return { id: String(row.id), summary: String(row.summary ?? ''), status: row.status, course };
  return { id: String(row.id), title: String(row.title ?? ''), course };
}

/** The table itself is missing, as opposed to anything else going wrong with it. */
const noBin = (error: QueryFailure) => ['PGRST205', '42P01'].includes(error?.code ?? '');

export async function deleteItemsTool(
  token: AuthenticatedToken,
  { kind, ids: asked }: z.infer<typeof DeleteItemsInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  const failed = (step: string, error: QueryFailure, message: string) =>
    queryFailed('delete_items', step, error, `${message} Nothing was deleted.`);
  try {
    const ids = [...new Set(asked)];
    if (kind === 'course') return await deleteCourses(token, ids, supabase);
    const { table, pointedAt } = DELETED_SHAPE[kind];
    const words = WORDS[kind];

    const owned = await supabase.from(table).select('*').eq('user_id', token.userId).in('id', ids);
    if (owned.error) return failed(`${table} read`, owned.error, `Akada could not read those ${words.many}.`);
    let rows = (owned.data ?? []) as Row[];

    // Tasks and sessions belong to the semester the student is in; one from a
    // past semester is not something a chat should reach into. The rest
    // belong to the student whatever the semester.
    const courseIds = [...new Set(rows.map((row) => row.course_id).filter(Boolean))] as string[];
    let courses = supabase.from('courses').select('id, code').eq('user_id', token.userId).in('id', courseIds);
    const thisTerm = kind === 'task' || kind === 'study_session';
    if (thisTerm) {
      const { semesterId } = await readStudentSettings(token, supabase);
      if (!semesterId) return toolError(NO_TERM);
      courses = courses.eq('semester_id', semesterId);
    }
    const courseRead = await courses;
    if (courseRead.error) return failed('courses read', courseRead.error, 'Akada could not load courses.');
    const codes = new Map(((courseRead.data ?? []) as { id: string; code: string }[]).map((row) => [row.id, row.code]));
    if (thisTerm) rows = rows.filter((row) => codes.has(String(row.course_id)));

    if (rows.length !== ids.length) {
      const found = new Set(rows.map((row) => String(row.id)));
      const missing = ids.filter((id) => !found.has(id));
      return toolError(`Nothing was deleted: ${missing.join(', ')} ${missing.length === 1 ? `is not a ${words.one}` : `are not ${words.many}`} in the student’s ${thisTerm ? 'semester' : 'Akada'}. Read them again with ${words.from}.`);
    }

    // What the database drops or unlinks along with the rows.
    const beside = await Promise.all([
      ...(kind === 'study_session'
        ? [supabase.from('session_segments').select('*').eq('user_id', token.userId).in('session_id', ids)]
        : []),
      ...pointedAt.map(({ table: from, column }) =>
        supabase.from(from).select(`id, ${column}`).eq('user_id', token.userId).in(column, ids),
      ),
    ]);
    const unread = beside.find((read) => read.error && !isMissingTable(read.error));
    if (unread) return failed('linked rows read', unread.error, `Akada could not read everything on those ${words.many}.`);
    const besides = beside.map((read) => (read.data ?? []) as unknown as Row[]);

    const saved = (row: Row): DeletedCopy => {
      if (kind === 'study_session') {
        return { row, segments: besides[0].filter((segment) => segment.session_id === row.id) };
      }
      const links = pointedAt
        .map(({ table: from, column }, index) => ({
          table: from,
          column,
          ids: besides[index].filter((other) => other[column] === row.id).map((other) => String(other.id)),
        }))
        .filter((link) => link.ids.length > 0);
      return links.length > 0 ? { row, links } : { row };
    };
    const deletedAt = new Date().toISOString();
    const kept = await supabase.from('deleted_items').upsert(
      rows.map((row) => ({
        user_id: token.userId,
        kind,
        item_id: row.id,
        title: titleOf(kind, row),
        course_code: codes.get(String(row.course_id)) ?? '',
        saved: saved(row),
        deleted_at: deletedAt,
      })),
      { onConflict: 'user_id,item_id' },
    );
    if (kept.error && !noBin(kept.error)) {
      return failed('copy write', kept.error, `Akada could not keep a copy of those ${words.many}.`);
    }

    const gone = await supabase.from(table).delete().in('id', ids).eq('user_id', token.userId);
    if (gone.error) {
      // Still there, so not something to restore.
      if (!kept.error) await supabase.from('deleted_items').delete().eq('user_id', token.userId).in('item_id', ids);
      return failed(`${table} delete`, gone.error, `Akada could not delete those ${words.many}.`);
    }

    const what = `Deleted ${rows.length} ${rows.length === 1 ? words.one : words.many}.`;
    return result({
      deleted: ids.map((id) => {
        const row = rows.find((one) => one.id === id)!;
        return deletedOut(kind, row, codes.get(String(row.course_id)) ?? null);
      }),
      restorable: !kept.error,
      message: kept.error
        ? `${what} This is permanent.`
        : `${what} The student can restore ${rows.length === 1 ? 'it' : 'them'} for ${DELETED_KEPT_DAYS} days in Akada: Settings, Claude.`,
    });
  } catch (cause) {
    return toolCrashed('delete_items', cause);
  }
}

export function registerDeleteTool(server: McpServer, token: AuthenticatedToken) {
  server.registerTool(
    'delete_items',
    {
      title: 'Delete from Akada',
      description: DELETE_ITEMS_DESCRIPTION,
      inputSchema: DeleteItemsInput,
      annotations: { destructiveHint: true },
    },
    async (input) => deleteItemsTool(token, input),
  );
}
