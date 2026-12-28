import { z } from 'zod';
import { SITE_URL } from '@/lib/site-url';
import type { readAccessToken } from '@/lib/mcp-auth';
import { siteUrl, type mcpSupabase } from './_shared';

/*
 * What every tool file replies with. These were copied into each tool file
 * (five copies of result and toolError, four of queryFailed and toolCrashed,
 * three of quizUrl); the wording of every reply is part of the connector's
 * contract, so it lives here once.
 */

/**
 * What a tool says when the student connected Claude before setting Akada
 * up. It names the tool that fixes it, and the app for a connection that may
 * only read, which is not offered that tool.
 */
export const NO_TERM =
  `This student has no term in Akada yet, so there are no courses. Ask which courses they are taking, then add_courses sets up the term and the courses together. They can also do it themselves at ${SITE_URL}.`;

/** A term with nothing in it, which reads as an empty list with no reason. */
export const NO_COURSES = 'No courses in Akada yet. Add them with add_courses.';

/**
 * A course_id that is not a course in the term Akada is on. Names both ways
 * out: "find the course again" alone goes round in a circle when the student
 * has no courses to find.
 */
export const COURSE_NOT_IN_TERM =
  'That course is not in the student’s term. find_course lists the ones that are; add_courses adds a new one.';

/** The same for notes, quizzes and weak points, which any term's course will do for. */
export const COURSE_NOT_THEIRS =
  'That course is not one of the student’s. find_course lists theirs; add_courses adds a new one.';

/**
 * An id a tool takes. Checked here rather than by `z.uuid()`, which also
 * prints its whole pattern into the tool list: about 200 characters a time,
 * some fifty times over, sent with every conversation. What reaches Claude is
 * a plain string, and a made-up id is still refused, in words it can act on.
 */
const UUID = z.uuid();
export const idParam = () =>
  z.string().refine((value) => UUID.safeParse(value).success, 'That is not an Akada id. Use an id from a read, such as find_course or get_tasks.');

export type AuthenticatedToken = ReturnType<typeof readAccessToken>;
export type McpSupabaseClient = ReturnType<typeof mcpSupabase>;

// Shape of a Supabase/PostgREST failure. Not imported from supabase-js
// because these tools also funnel plain Errors through the same reporting.
export type QueryFailure = { message?: string; code?: string; details?: string; hint?: string } | null;

/**
 * The codes PostgREST and Postgres give for a table or column that is not
 * there: a project that has not re-run supabase/schema.sql since an additive
 * migration.
 */
const MISSING_TABLE_CODES = ['PGRST205', '42P01', 'PGRST204', '42703'];

export function isMissingTable(error: QueryFailure): boolean {
  return Boolean(error?.code && MISSING_TABLE_CODES.includes(error.code));
}

export function result(value: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(value) }],
    structuredContent: value as Record<string, unknown>,
  };
}

export function toolError(message: string) {
  return { content: [{ type: 'text' as const, text: message }], isError: true };
}

/**
 * For a column that is read, changed and written back whole. `attempt` writes
 * only if nothing changed since it read, and says null when something had, so
 * it is read again and nobody's change is lost. Claude often sends calls at
 * the same moment: one gets through each time round, so the tries are how many
 * can arrive together.
 */
const WRITE_TRIES = 10;
export async function untilWritten<T>(attempt: () => Promise<T | null>, giveUp: string) {
  for (let tries = 0; tries < WRITE_TRIES; tries += 1) {
    if (tries > 0) await new Promise((resolve) => setTimeout(resolve, 20 + Math.random() * 80));
    const reply = await attempt();
    if (reply) return reply;
  }
  return toolError(giveUp);
}

/** Codes, messages and hints only: PostgREST puts row values in `details`. */
export function describeFailure(error: QueryFailure) {
  return [error?.code, error?.message, error?.hint].filter(Boolean).join(' | ');
}

/**
 * A read or write that came back with an error, logged with its cause and
 * reported with the reason on the end. `notSetUp`, when given, is what to say
 * instead when the cause is a table the project does not have yet.
 */
export function queryFailed(tool: string, step: string, error: QueryFailure, message: string, notSetUp?: string) {
  console.error(`[mcp:${tool}] ${step} failed`, { code: error?.code, message: error?.message, hint: error?.hint });
  if (notSetUp && isMissingTable(error)) return toolError(notSetUp);
  const reason = describeFailure(error);
  return toolError(reason ? `${message} (${reason})` : message);
}

export function toolCrashed(tool: string, cause: unknown) {
  const reason = cause instanceof Error ? cause.message : String(cause ?? '');
  console.error(`[mcp:${tool}] unhandled failure`, reason);
  return toolError(`Akada is not configured or your session has expired. Reconnect the connector and try again.${reason ? ` (${reason})` : ''}`);
}

export function quizUrl(id: string): string | null {
  try {
    return `${siteUrl()}/notes/quiz?q=${encodeURIComponent(id)}`;
  } catch {
    return null;
  }
}
