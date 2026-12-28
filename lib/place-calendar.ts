/** The space left between the calendar and its field, or the screen's edge. */
const GAP = 8;

/**
 * Where the calendar's top edge goes, in window coordinates: under the field,
 * over it when there is no room under, and where neither has room, moved to
 * stay inside `top` and `bottom` even if it covers the field. The month
 * arrows are along its top, so when it cannot fit at all the top is kept.
 */
export function placeCalendar({
  field,
  height,
  top,
  bottom,
}: {
  field: { top: number; bottom: number };
  height: number;
  top: number;
  bottom: number;
}): number {
  const under = field.bottom + GAP;
  if (under + height <= bottom) return under;
  const over = field.top - GAP - height;
  if (over >= top) return over;
  return Math.max(top + GAP, Math.min(under, bottom - GAP - height));
}

/** The part of the window `el` can be seen in: the screen, less any scrolling sheet it sits in. */
export function visibleBounds(el: HTMLElement): { top: number; bottom: number } {
  let top = 0;
  let bottom = window.innerHeight;
  for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
    if (!/auto|scroll/.test(getComputedStyle(node).overflowY)) continue;
    const box = node.getBoundingClientRect();
    top = Math.max(top, box.top);
    bottom = Math.min(bottom, box.bottom);
  }
  return { top, bottom };
}
