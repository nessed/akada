/**
 * The address a sign-up is waiting on, for the check-your-email page.
 *
 * It is kept in this tab's session storage rather than the URL, where it
 * would end up in browser history and the host's request logs. Without it
 * the page could neither say which address it wrote to, so a typo was
 * invisible, nor send the mail again.
 */
const KEY = 'akada.signup';

export interface PendingSignUp {
  email: string;
  /** Where the confirmation link goes on to, when it is not setup. */
  next: string | null;
}

export function rememberSignUp(email: string, next: string | null) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ email, next } satisfies PendingSignUp));
  } catch {
    // Private mode: the page falls back to not naming the address.
  }
}

export function readPendingSignUp(): PendingSignUp | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<PendingSignUp>;
    if (typeof value.email !== 'string' || !value.email) return null;
    return { email: value.email, next: typeof value.next === 'string' ? value.next : null };
  } catch {
    return null;
  }
}
