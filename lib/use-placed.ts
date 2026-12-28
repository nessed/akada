'use client';

import { useEffect, useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';
import { placeCalendar, visibleBounds } from './place-calendar';

/** The least a panel keeps between itself and the side of the screen. */
const EDGE = 12;

/**
 * Where a panel hung off a field goes: the calendar, a list of courses.
 *
 * On the page it is placed against its field and scrolls with it. In a bottom
 * sheet it is fixed to the window instead, because a sheet scrolls inside
 * itself when the screen is short, and a scrolling box cuts off whatever
 * hangs out of it. The sheet moves when the keyboard comes or goes, so the
 * panel is placed again then, and scrolling the sheet closes it.
 */
export function usePlaced(
  open: boolean,
  field: RefObject<HTMLElement | null>,
  panel: RefObject<HTMLElement | null>,
  close: () => void,
  /** As wide as its field, for a list of choices. */
  matchWidth = false,
): CSSProperties {
  const [style, setStyle] = useState<CSSProperties>({ top: 0, left: 0 });

  useLayoutEffect(() => {
    if (!open) return;
    const root = field.current;
    const box = panel.current;
    if (!root || !box) return;
    const sheet = root.closest<HTMLElement>('.sheet-lift');

    const place = () => {
      const at = root.getBoundingClientRect();
      const width = matchWidth ? { width: at.width } : null;
      const height = box.offsetHeight;
      const slide = Math.min(0, window.innerWidth - EDGE - (matchWidth ? at.width : box.offsetWidth) - at.left);
      if (sheet) {
        const bottom = window.visualViewport?.height ?? window.innerHeight;
        setStyle({ position: 'fixed', top: placeCalendar({ field: at, height, top: 0, bottom }), left: at.left + slide, ...width });
      } else {
        setStyle({ top: placeCalendar({ field: at, height, ...visibleBounds(root) }) - at.top, left: slide, ...width });
      }
    };
    place();
    if (!sheet) return;

    // Once at the first word of the keyboard, once when the sheet has settled.
    let settle = 0;
    const again = () => {
      place();
      window.clearTimeout(settle);
      settle = window.setTimeout(place, 260);
    };
    window.visualViewport?.addEventListener('resize', again);
    window.addEventListener('resize', again);
    return () => {
      window.clearTimeout(settle);
      window.visualViewport?.removeEventListener('resize', again);
      window.removeEventListener('resize', again);
    };
  }, [open, field, panel, matchWidth]);

  useEffect(() => {
    if (!open) return;
    const sheet = field.current?.closest<HTMLElement>('.sheet-lift');
    if (!sheet) return;
    const onScroll = (event: Event) => {
      // The panel's own list scrolls without closing it.
      if (!panel.current?.contains(event.target as Node)) close();
    };
    sheet.addEventListener('scroll', onScroll, true);
    return () => sheet.removeEventListener('scroll', onScroll, true);
  }, [open, field, panel, close]);

  return style;
}
