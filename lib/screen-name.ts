// The name of the screen at an address, and the only thing Akada ever says to
// the count of opened screens (components/ScreenCount.tsx).
//
// A list of the screens, not a list of things to strip: an address nobody
// thought of (a mistyped one, a new page, a link with an id in it) has no name
// and is not counted, where a rule that strips would let it through.
//
// Left out on purpose: /auth, /api and /claude, the pages a sign-in link or a
// connection passes through.

const SCREENS = new Set([
  '/',
  '/courses',
  '/dashboard',
  '/docs',
  '/guide',
  '/notes',
  '/notes/quiz',
  '/onboarding',
  '/privacy',
  '/settings',
  '/stats',
  '/tasks',
  '/terms',
  '/timer',
]);

/** "/courses/[course]" for any course, never which one. Null: do not count. */
export function screenName(pathname: string | null | undefined): string | null {
  if (!pathname) return null;
  const path = pathname.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  if (SCREENS.has(path)) return path;
  if (/^\/courses\/[^/]+$/.test(path)) return '/courses/[course]';
  return null;
}

/**
 * A page view with nothing in its address but the screen, or null to send
 * nothing. The last word before anything leaves the browser, whatever the
 * script put in the address.
 */
export function nameOnly<E extends { type: string; url: string }>(event: E): E | null {
  if (event.type !== 'pageview') return null;
  let url: URL;
  try {
    url = new URL(event.url);
  } catch {
    return null;
  }
  const name = screenName(url.pathname);
  return name ? { ...event, url: url.origin + name } : null;
}
