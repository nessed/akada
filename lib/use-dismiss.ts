'use client';

import { useEffect, type Dispatch, type RefObject, type SetStateAction } from 'react';

/**
 * Closes a dropdown on a press outside it or on Escape, while it is open.
 * One copy for the pickers that had the same effect written out each.
 *
 * Escape stops at the dropdown. It used to reach the page as well, which
 * closed the form under it and lost what had been typed.
 */
export function useDismiss(
  rootRef: RefObject<HTMLElement | null>,
  open: boolean,
  setOpen: Dispatch<SetStateAction<boolean>>,
) {
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [rootRef, open, setOpen]);
}
