/**
 * Setup half done, kept on the device until it is written to the account.
 *
 * Nothing is saved server-side before the last step, so a refresh, a phone
 * dropping the tab or a trip back to the inbox used to take every course
 * with it. Under the `akada.` prefix, so sign-out clears it and another
 * account never sees it (lib/session-cleanup.ts).
 */
const KEY = 'akada.setup.v1';

export interface DraftCourse {
  code: string;
  name: string;
  credits: number;
  section: string | null;
  instructor: string | null;
  meetingTime: string | null;
  color: string;
  tint: string;
  weeklyGoalHours: number;
}

export interface SetupDraft {
  courses: DraftCourse[];
  start: string;
  end: string;
}

export function saveSetupDraft(draft: SetupDraft) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // Private mode: setup still works, it just does not survive a refresh.
  }
}

export function clearSetupDraft() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // As above.
  }
}

const text = (v: unknown): v is string => typeof v === 'string';
const textOrNull = (v: unknown) => v === null || text(v);

function isDraftCourse(value: unknown): value is DraftCourse {
  if (!value || typeof value !== 'object') return false;
  const c = value as Record<string, unknown>;
  return (
    text(c.code) && c.code !== '' && text(c.name) && text(c.color) && text(c.tint) &&
    typeof c.credits === 'number' && typeof c.weeklyGoalHours === 'number' &&
    textOrNull(c.section) && textOrNull(c.instructor) && textOrNull(c.meetingTime)
  );
}

/** Null for nothing kept, or anything that does not read as a draft. */
export function readSetupDraft(): SetupDraft | null {
  try {
    const value = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<SetupDraft> | null;
    if (!value || !Array.isArray(value.courses)) return null;
    return {
      courses: value.courses.filter(isDraftCourse),
      start: text(value.start) ? value.start : '',
      end: text(value.end) ? value.end : '',
    };
  } catch {
    return null;
  }
}
