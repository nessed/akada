/**
 * How many pages someone meant. An outline says "pp. 3-46", so that is what
 * gets typed; dropping the dash used to file it as 346 pages, which is a
 * fortnight of reading time out of nowhere. Null for blank or unreadable.
 */
export function pagesTyped(value: string): number | null {
  const text = value.trim();
  const range = /^(\d+)-(\d+)$/.exec(text);
  if (range) {
    const [from, to] = [Number(range[1]), Number(range[2])];
    return to >= from ? to - from + 1 : null;
  }
  const count = /^\d+$/.test(text) ? Number(text) : 0;
  return count > 0 ? count : null;
}
