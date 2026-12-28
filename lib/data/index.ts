import type { DataProvider } from './data-provider';
import { SupabaseAdapter } from './supabase-adapter';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const hasSupabaseConfig = Boolean(supabaseUrl && supabaseAnonKey);

/**
 * Dev-only escape hatch: run the whole app against localStorage with no
 * backend. It has to be opted into by hand. An implicit fallback meant a
 * production deploy with missing env vars looked completely healthy while
 * writing every user's data into their own browser, where it was silently
 * lost the moment they switched device or cleared site data.
 */
const localFallbackEnabled =
  process.env.NODE_ENV !== 'production' &&
  process.env.NEXT_PUBLIC_USE_LOCAL_DATA === 'true';

export const MISSING_SUPABASE_CONFIG_MESSAGE =
  'Akada is not configured: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are both required. ' +
  'Copy .env.example to .env.local and fill them in. ' +
  'To run locally with no backend, set NEXT_PUBLIC_USE_LOCAL_DATA=true (development only).';

if (!hasSupabaseConfig && !localFallbackEnabled) {
  // Thrown at import time so `next build` fails loudly rather than shipping a
  // deploy that quietly persists every user's data to their own browser.
  throw new Error(MISSING_SUPABASE_CONFIG_MESSAGE);
}

// The Supabase variables are inlined at build time, so in a configured build
// the second branch is dead and the bundler leaves the whole local adapter out
// of the client JS. A static import would ship it to every production visitor.
export const db: DataProvider =
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ? new SupabaseAdapter()
    : new (require('./local-adapter') as typeof import('./local-adapter')).LocalAdapter();

export { AlreadyLoggedError } from './already-logged';
export type { DataProvider } from './data-provider';
export type {
  Assessment,
  CourseGrading,
  DropRule,
  GradingBasis,
  PendingScheme,
  Course,
  RecallAnswer,
  RecallRecord,
  RecallRecordInput,
  RecallRecords,
  RecallSource,
  RecallVerdict,
  Session,
  SessionRecovery,
  SessionSegment,
  NoteCheckResult,
  NoteRead,
  NoteSource,
  StudyNote,
  StudyNoteInput,
  StudyNotes,
  Quiz,
  QuizAttempt,
  QuizQuestion,
  QuizWrittenMark,
  Quizzes,
  WeakPoint,
  WeakPointErrorType,
  WeakPointStatus,
  WeakPoints,
  Task,
  TaskCompletedVia,
  TaskKind,
  TaskSubtask,
  Semester,
  NewSemesterInput,
  TaskPriority,
  SessionFilters,
  TaskFilters,
  UserSettings,
} from './types';
