import type { McpServer } from '@modelcontextprotocol/server';
import { toolError } from './_tool-kit';

/**
 * Tools the connector used to have, and what does the job now. A chat that
 * was open before they went may still call one by name; it gets told where to
 * go rather than "not found". They are not in the tool list.
 */
export const RETIRED_TOOLS: Record<string, string> = {
  get_overview: 'Use get_briefing for how things stand, or find_course for courses.',
  get_current_session: 'Use get_briefing: current_session is in it.',
  get_quiz_format: 'Use send_quiz: its description has the format.',
  get_reading_backlog: 'Use get_briefing for the backlog, or get_tasks with kind "reading".',
  get_recall: 'Use get_weak_points for what to ask about.',
  record_recall: 'Use resolve_weak_point for one they got right, record_weak_points for one they missed.',
  keep_for_recall: 'Use record_weak_points for something to come back to.',
  record_note_checks: 'Use record_weak_points for what they missed.',
  reopen_weak_point: 'Use record_weak_points: recording it again reopens it.',
  reorder_tasks: 'The student changes the order in Akada, on the course page. get_tasks reads the list.',
  reorder_courses: 'The student changes the order in Akada: Settings, Courses. find_course reads the list.',
  get_grading_scheme: 'Use get_grades.',
  get_grade_projection: 'Use get_grades, with target_percent.',
  delete_tasks: 'Use delete_items with kind "task".',
  delete_study_session: 'Use delete_items with kind "study_session".',
  delete_note: 'Use delete_items with kind "note".',
  delete_quiz: 'Use delete_items with kind "quiz".',
  delete_weak_points: 'Use delete_items with kind "weak_point".',
  delete_course: 'Use delete_items with kind "course".',
};

/** Call this before registering tools: the first one sets the handler. */
export function answerRetiredTools(server: McpServer) {
  type Handler = (request: { params: { name: string } }, ...rest: unknown[]) => unknown;
  const set = server.server.setRequestHandler.bind(server.server) as unknown as (method: string, handler: Handler) => void;
  server.server.setRequestHandler = ((method: string, handler: Handler) =>
    set(
      method,
      method === 'tools/call'
        ? (request, ...rest) => {
            const now = Object.hasOwn(RETIRED_TOOLS, request.params.name) ? RETIRED_TOOLS[request.params.name] : null;
            return now
              ? toolError(`${request.params.name} is no longer an Akada tool, and nothing was done. ${now}`)
              : handler(request, ...rest);
          }
        : handler,
    )) as typeof server.server.setRequestHandler;
  return server;
}
