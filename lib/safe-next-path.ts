/**
 * Where to go after signing in, from `?next=`: a path on this site, or null.
 *
 * Read the way a browser reads it, because checking the text is not enough. A
 * browser drops tabs and new lines and takes a backslash for a slash, so
 * "/<tab>/evil.com" passed a check for "//" and still left the site. The path
 * that comes out is looked at again, since "/.//evil.com" resolves to one that
 * starts with two slashes.
 */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith('/')) return null;
  const here = 'https://here.invalid';
  let url: URL;
  try {
    url = new URL(raw, here);
  } catch {
    return null;
  }
  if (url.origin !== here || url.pathname.startsWith('//')) return null;
  return url.pathname + url.search + url.hash;
}
