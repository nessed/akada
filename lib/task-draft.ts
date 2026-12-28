import type { TaskKind } from '@/lib/data/types';

/**
 * A new task as far as it was typed, kept in this tab until it is added or
 * cancelled. On a phone Back is how a keyboard or a sheet is put away, and it
 * leaves the page instead, taking the words with it. Under the `akada.` prefix,
 * so signing out clears it (lib/session-cleanup.ts).
 */
export interface TaskDraft {
  title: string;
  due: string;
  kind: TaskKind | null;
  pages: string;
  weight: string;
}

const KEY = 'akada.task.draft.v1';
const KINDS: TaskKind[] = ['task', 'reading', 'exam'];

export function loadTaskDraft(): TaskDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = JSON.parse(window.sessionStorage.getItem(KEY) || 'null') as Partial<TaskDraft> | null;
    if (!raw || typeof raw.title !== 'string' || !raw.title.trim()) return null;
    const text = (v: unknown) => (typeof v === 'string' ? v : '');
    return {
      title: raw.title,
      due: /^\d{4}-\d{2}-\d{2}$/.test(text(raw.due)) ? text(raw.due) : '',
      kind: KINDS.find((k) => k === raw.kind) ?? null,
      pages: text(raw.pages),
      weight: text(raw.weight),
    };
  } catch {
    return null;
  }
}

export function saveTaskDraft(draft: TaskDraft): void {
  if (typeof window === 'undefined') return;
  try {
    if (draft.title.trim()) window.sessionStorage.setItem(KEY, JSON.stringify(draft));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // Private mode or a full quota: the form still works, it just won't survive Back.
  }
}

export function clearTaskDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to do.
  }
}
