'use client';

import { useEffect, useRef, type RefObject } from 'react';

/**
 * Let Enter do what a sheet's main button does.
 *
 * Plain Enter from anywhere on the sheet, except where Enter already means
 * something: on a button or link it presses that control, and in a note it
 * starts a new line, so a note takes ⌘/Ctrl+Enter instead. Held keys and
 * IME compositions are ignored.
 */
export function useEnterKey(active: boolean, onEnter: () => void) {
  const handler = useRef(onEnter);
  useEffect(() => {
    handler.current = onEnter;
  });

  useEffect(() => {
    if (!active) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Enter' || event.repeat || event.isComposing || event.defaultPrevented) return;
      if (event.shiftKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('button, a, select, summary')) return;
      const inNote = !!target?.closest('textarea, [contenteditable=true]');
      if (inNote && !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      handler.current();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [active]);
}

/**
 * Bring the keyboard to a sheet when it opens and give it back after.
 *
 * Opened with a mouse, focus stayed on the button behind that opened the
 * sheet, so Enter pressed that button again and never reached useEnterKey.
 * A field that focuses itself on opening keeps the focus.
 */
export function useSheetFocus(open: boolean, sheet: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const panel = sheet.current;
    const focused = document.activeElement;
    if (!panel || panel.contains(focused)) return;
    panel.focus({ preventScroll: true });
    return () => {
      const now = document.activeElement;
      const wasHere = now === null || now === document.body || panel.contains(now);
      if (wasHere && focused instanceof HTMLElement && focused.isConnected) {
        focused.focus({ preventScroll: true });
      }
    };
  }, [open, sheet]);
}
