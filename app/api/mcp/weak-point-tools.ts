import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { WEAK_POINT_ERROR_TYPES } from '@/lib/data/types';
import {
  WEAK_POINT_CONFUSION_MAX,
  WEAK_POINT_REF_MAX,
  WEAK_POINT_SUMMARY_MAX,
  findSameWeakPoint,
  inSection,
  rankWeakPoints,
} from '@/lib/weak-points';
import { mcpSupabase } from './_shared';
import {
  COURSE_NOT_THEIRS,
  idParam,
  queryFailed as reportFailure,
  result,
  toolCrashed,
  toolError,
  quizUrl,
  type AuthenticatedToken,
  type McpSupabaseClient,
  type QueryFailure,
} from './_tool-kit';

/**
 * The weak point tools. After an assistant marks a quiz it writes down each
 * distinct confusion it found, filed under the course and the section and
 * pages it comes from; the same confusion found again counts against the row
 * already there (lib/weak-points.ts has the rule). The student sees them on
 * the course page and, with an exam a week out, on Today; an assistant reads
 * them back with get_weak_points to know what to drill before the exam, and
 * delete_weak_points removes ones that should never have been logged.
 */


interface WeakPointRow {
  id: string;
  course_id: string;
  task_id: string | null;
  quiz_id: string | null;
  section: string | null;
  page_ref: string | null;
  summary: string;
  confusion: string | null;
  error_type: string;
  times_missed: number;
  first_seen_at: string;
  last_seen_at: string;
  status: 'open' | 'fixed';
  fixed_at: string | null;
}



const NOT_SET_UP =
  'Weak points are not set up in this Akada database yet. The student needs to run the latest supabase/schema.sql once.';

function queryFailed(tool: string, step: string, error: QueryFailure, message: string) {
  return reportFailure(tool, step, error, message, NOT_SET_UP);
}



async function titles(supabase: McpSupabaseClient, userId: string, table: 'quizzes' | 'tasks', ids: (string | null)[]) {
  const map = new Map<string, string>();
  const wanted = [...new Set(ids.filter((id): id is string => !!id))];
  if (!wanted.length) return map;
  const { data } = await supabase.from(table).select('id, title').eq('user_id', userId).in('id', wanted);
  for (const row of (data ?? []) as { id: string; title: string }[]) map.set(row.id, row.title);
  return map;
}

function shape(row: WeakPointRow, quizTitles: Map<string, string>, taskTitles: Map<string, string>) {
  return {
    id: row.id,
    section: row.section || null,
    page_ref: row.page_ref || null,
    summary: row.summary,
    confusion: row.confusion || null,
    error_type: row.error_type,
    times_missed: row.times_missed,
    first_seen_at: row.first_seen_at,
    last_seen_at: row.last_seen_at,
    status: row.status,
    fixed_at: row.fixed_at,
    quiz: row.quiz_id ? { id: row.quiz_id, title: quizTitles.get(row.quiz_id) ?? null, url: quizUrl(row.quiz_id) } : null,
    task: row.task_id ? { id: row.task_id, title: taskTitles.get(row.task_id) ?? null } : null,
  };
}

/* ── Inputs ─────────────────────────────────────────────────────────── */

const WeakPointItem = z.object({
  section: z.string().trim().max(WEAK_POINT_REF_MAX).default('').describe('e.g. "1.3"'),
  page_ref: z.string().trim().max(WEAK_POINT_REF_MAX).default('').describe('e.g. "p.22-24"'),
  summary: z.string().trim().min(1).max(WEAK_POINT_SUMMARY_MAX).describe('One line on what goes wrong.'),
  confusion: z.string().trim().max(WEAK_POINT_CONFUSION_MAX).optional().describe('"X vs Y", worded the same way each time.'),
  error_type: z
    .enum(WEAK_POINT_ERROR_TYPES)
    .describe(
      'concept: the idea itself. assumption: used where it does not hold. algebra: the working. graph: read or drawn wrong. evidence: weak support. command_word: answered a different question. careless: a slip.',
    ),
});

export const RecordWeakPointsInput = z.object({
  course_id: idParam(),
  quiz_id: idParam().optional(),
  task_id: idParam().optional(),
  items: z.array(WeakPointItem).min(1).max(30),
});

export const GetWeakPointsInput = z.object({
  course_id: idParam(),
  status: z.enum(['open', 'fixed', 'all']).default('open'),
  section: z.string().trim().max(WEAK_POINT_REF_MAX).optional().describe('Only this section and the ones under it: "1" takes 1.3.'),
  limit: z.number().int().min(1).max(200).default(50),
});

export const WeakPointIdInput = z.object({ id: idParam() });

export const DeleteWeakPointsInput = z.object({ ids: z.array(idParam()).min(1).max(200) });

/* ── Tools ──────────────────────────────────────────────────────────── */

export async function recordWeakPointsTool(
  token: AuthenticatedToken,
  { course_id, quiz_id, task_id, items }: z.infer<typeof RecordWeakPointsInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const course = await supabase.from('courses').select('id, code').eq('id', course_id).eq('user_id', token.userId).maybeSingle();
    if (course.error) return queryFailed('record_weak_points', 'course lookup', course.error, 'Akada could not look up that course.');
    if (!course.data) return toolError(COURSE_NOT_THEIRS);
    if (quiz_id) {
      const { data, error } = await supabase.from('quizzes').select('id, course_id').eq('id', quiz_id).eq('user_id', token.userId).maybeSingle();
      if (error) return queryFailed('record_weak_points', 'quiz lookup', error, 'Akada could not look up that quiz.');
      if (!data) return toolError('That quiz is not in the student’s Akada. Find it with list_quizzes.');
      if (data.course_id && data.course_id !== course_id) return toolError('That quiz is filed under a different course than course_id.');
    }
    if (task_id) {
      const { data, error } = await supabase.from('tasks').select('id, course_id').eq('id', task_id).eq('user_id', token.userId).maybeSingle();
      if (error) return queryFailed('record_weak_points', 'task lookup', error, 'Akada could not look up that task.');
      if (!data) return toolError('That task is not one of the student’s. Find it with get_tasks.');
      if (data.course_id !== course_id) return toolError('That task belongs to a different course than course_id.');
    }

    const existing = await supabase.from('weak_points').select('*').eq('user_id', token.userId).eq('course_id', course_id);
    if (existing.error) return queryFailed('record_weak_points', 'weak points read', existing.error, 'Akada could not read the course’s weak points.');
    const pool = ((existing.data ?? []) as WeakPointRow[]).map((row) => ({ row, summary: row.summary, confusion: row.confusion ?? '' }));
    const touched = new Set<string>();
    const now = new Date().toISOString();
    const recorded: { id: string; summary: string; times_missed: number; outcome: 'new' | 'repeat' | 'reopened' | 'same_as_above' }[] = [];

    // One item is one write, so a failure part way leaves the first ones saved.
    // Sent again whole, those would each count as missed once more.
    const rest = () =>
      recorded.length === 0
        ? ' None of them were saved.'
        : ` The first ${recorded.length === 1 ? 'item was' : `${recorded.length} items were`} saved. Send only the rest again, starting at “${items[recorded.length].summary}”: sending a saved one again counts it as missed twice.`;

    for (const item of items) {
      const confusion = item.confusion ?? '';
      const same = findSameWeakPoint(pool, { summary: item.summary, confusion });
      if (same && touched.has(same.row.id)) {
        // Two items in one marking that are the same confusion count once.
        recorded.push({ id: same.row.id, summary: same.row.summary, times_missed: same.row.times_missed, outcome: 'same_as_above' });
        continue;
      }
      if (same) {
        const reopened = same.row.status === 'fixed';
        const patch = {
          times_missed: same.row.times_missed + 1,
          last_seen_at: now,
          status: 'open' as const,
          fixed_at: null,
          quiz_id: quiz_id ?? same.row.quiz_id,
          task_id: task_id ?? same.row.task_id,
          section: same.row.section || item.section,
          page_ref: same.row.page_ref || item.page_ref,
          confusion: same.row.confusion || confusion || null,
        };
        const { error } = await supabase.from('weak_points').update(patch).eq('id', same.row.id).eq('user_id', token.userId);
        if (error) return queryFailed('record_weak_points', 'weak point update', error, `Akada could not update a weak point.${rest()}`);
        Object.assign(same.row, patch);
        same.confusion = same.row.confusion ?? '';
        touched.add(same.row.id);
        recorded.push({ id: same.row.id, summary: same.row.summary, times_missed: patch.times_missed, outcome: reopened ? 'reopened' : 'repeat' });
        continue;
      }
      const { data, error } = await supabase
        .from('weak_points')
        .insert({
          user_id: token.userId,
          course_id,
          quiz_id: quiz_id ?? null,
          task_id: task_id ?? null,
          section: item.section,
          page_ref: item.page_ref,
          summary: item.summary,
          confusion: confusion || null,
          error_type: item.error_type,
          times_missed: 1,
          first_seen_at: now,
          last_seen_at: now,
          status: 'open',
        })
        .select('*')
        .single();
      if (error) return queryFailed('record_weak_points', 'weak point insert', error, `Akada could not save a weak point.${rest()}`);
      const row = data as WeakPointRow;
      pool.push({ row, summary: row.summary, confusion: row.confusion ?? '' });
      touched.add(row.id);
      recorded.push({ id: row.id, summary: row.summary, times_missed: 1, outcome: 'new' });
    }

    const count = (outcome: string) => recorded.filter((r) => r.outcome === outcome).length;
    const parts = [
      count('new') && `${count('new')} new`,
      count('repeat') && `${count('repeat')} missed again`,
      count('reopened') && `${count('reopened')} reopened after being fixed`,
    ].filter(Boolean);
    return result({
      recorded,
      message: `Recorded under ${course.data.code}: ${parts.join(', ') || 'nothing new'}. The student sees them on the course page, and on Today when an exam is a week out.`,
    });
  } catch (cause) {
    return toolCrashed('record_weak_points', cause);
  }
}

export async function getWeakPointsTool(
  token: AuthenticatedToken,
  { course_id, status, section, limit }: z.infer<typeof GetWeakPointsInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    let request = supabase.from('weak_points').select('*').eq('user_id', token.userId).eq('course_id', course_id);
    if (status !== 'all') request = request.eq('status', status);
    const { data, error } = await request;
    if (error) return queryFailed('get_weak_points', 'weak points read', error, 'Akada could not read the weak points.');
    let rows = (data ?? []) as WeakPointRow[];
    if (section) rows = rows.filter((row) => inSection(row.section ?? '', section));
    const ranked = rankWeakPoints(rows.map((row) => ({ row, timesMissed: row.times_missed, lastSeenAt: row.last_seen_at }))).map((r) => r.row).slice(0, limit);
    const [quizTitles, taskTitles] = await Promise.all([
      titles(supabase, token.userId, 'quizzes', ranked.map((r) => r.quiz_id)),
      titles(supabase, token.userId, 'tasks', ranked.map((r) => r.task_id)),
    ]);
    return result({ weak_points: ranked.map((row) => shape(row, quizTitles, taskTitles)), count: ranked.length });
  } catch (cause) {
    return toolCrashed('get_weak_points', cause);
  }
}

async function setStatus(tool: string, token: AuthenticatedToken, id: string, status: 'open' | 'fixed', supabase: McpSupabaseClient) {
  try {
    const { data, error } = await supabase
      .from('weak_points')
      .update({ status, fixed_at: status === 'fixed' ? new Date().toISOString() : null })
      .eq('id', id)
      .eq('user_id', token.userId)
      .select('*')
      .maybeSingle();
    if (error) return queryFailed(tool, 'weak point update', error, 'Akada could not update that weak point.');
    if (!data) return toolError('That weak point is not in the student’s Akada. Find it with get_weak_points.');
    const row = data as WeakPointRow;
    return result({
      weak_point: shape(row, new Map(), new Map()),
      message: status === 'fixed' ? `Marked fixed: “${row.summary}”.` : `Open again: “${row.summary}”.`,
    });
  } catch (cause) {
    return toolCrashed(tool, cause);
  }
}

export function resolveWeakPointTool(token: AuthenticatedToken, { id }: z.infer<typeof WeakPointIdInput>, supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken)) {
  return setStatus('resolve_weak_point', token, id, 'fixed', supabase);
}

export function reopenWeakPointTool(token: AuthenticatedToken, { id }: z.infer<typeof WeakPointIdInput>, supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken)) {
  return setStatus('reopen_weak_point', token, id, 'open', supabase);
}

export async function deleteWeakPointsTool(
  token: AuthenticatedToken,
  { ids }: z.infer<typeof DeleteWeakPointsInput>,
  supabase: McpSupabaseClient = mcpSupabase(token.supabaseAccessToken),
) {
  try {
    const wanted = [...new Set(ids)];
    // Every id has to be the student's before any of them goes, so a stale id
    // in the list deletes nothing rather than half the list.
    const owned = await supabase.from('weak_points').select('*').eq('user_id', token.userId).in('id', wanted);
    if (owned.error) return queryFailed('delete_weak_points', 'weak points read', owned.error, 'Akada could not read those weak points.');
    const rows = (owned.data ?? []) as WeakPointRow[];
    if (rows.length !== wanted.length) {
      const found = new Set(rows.map((row) => row.id));
      const missing = wanted.filter((id) => !found.has(id));
      return toolError(`Nothing was deleted: ${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} not in the student’s Akada. Find them with get_weak_points (status "all").`);
    }
    const { error } = await supabase.from('weak_points').delete().eq('user_id', token.userId).in('id', wanted);
    if (error) return queryFailed('delete_weak_points', 'weak points delete', error, 'Akada could not delete those weak points.');
    return result({
      deleted: rows.map((row) => ({ id: row.id, summary: row.summary, status: row.status })),
      message: `Deleted ${rows.length} weak point${rows.length === 1 ? '' : 's'}. They are gone from Akada, not marked fixed.`,
    });
  } catch (cause) {
    return toolCrashed('delete_weak_points', cause);
  }
}

/* ── Registration ───────────────────────────────────────────────────── */

const RECORD_DESCRIPTION = 'Record what the student gets wrong in a course, from a marked quiz, a retest, or their own words: one item per confusion, not per question. The same confusion again counts on the one already there, and reopens it if it was fixed.';

const GET_DESCRIPTION = 'Read what the student keeps getting wrong in one course, most often missed first, with the section, pages and times missed. For "what should I revise", "test me on what I get wrong" and exam prep.';

const RESOLVE_DESCRIPTION = 'Mark a weak point fixed once the student has got it right when tested again. One that was never theirs is removed with delete_weak_points.';

const REOPEN_DESCRIPTION = 'Open a weak point marked fixed again, when the student gets it wrong again or asks for it back on the list.';

const DELETE_DESCRIPTION = 'Permanently delete weak points from Akada, open or fixed. For ones that should never have been logged: recorded by mistake, a duplicate, the wrong course, or anything the student asks to have removed. This is different from resolve_weak_point: a deleted weak point is gone, it does not count as fixed and does not come back as a repeat. Read them with get_weak_points (status "all") and pass the ids. If any id is not the student’s, nothing is deleted.';

export function registerWeakPointTools(server: McpServer, token: AuthenticatedToken) {
  server.registerTool(
    'record_weak_points',
    { title: 'Record weak points in Akada', description: RECORD_DESCRIPTION, inputSchema: RecordWeakPointsInput, annotations: { destructiveHint: false, idempotentHint: false } },
    async (input) => recordWeakPointsTool(token, input),
  );
  server.registerTool(
    'get_weak_points',
    { title: 'Read a course’s weak points', description: GET_DESCRIPTION, inputSchema: GetWeakPointsInput, annotations: { readOnlyHint: true } },
    async (input) => getWeakPointsTool(token, input),
  );
  server.registerTool(
    'resolve_weak_point',
    { title: 'Mark a weak point fixed', description: RESOLVE_DESCRIPTION, inputSchema: WeakPointIdInput, annotations: { destructiveHint: false, idempotentHint: true } },
    async (input) => resolveWeakPointTool(token, input),
  );
  server.registerTool(
    'reopen_weak_point',
    { title: 'Open a weak point again', description: REOPEN_DESCRIPTION, inputSchema: WeakPointIdInput, annotations: { destructiveHint: false, idempotentHint: true } },
    async (input) => reopenWeakPointTool(token, input),
  );
  server.registerTool(
    'delete_weak_points',
    { title: 'Delete weak points', description: DELETE_DESCRIPTION, inputSchema: DeleteWeakPointsInput, annotations: { destructiveHint: true } },
    async (input) => deleteWeakPointsTool(token, input),
  );
}
