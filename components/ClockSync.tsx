'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { db } from '@/lib/data';
import { dayEndUnsent, syncDayEnd } from '@/lib/day-end';
import { usePreferences } from '@/lib/preferences';

/** How long an open page goes before coming back to it asks the account again. */
const RECHECK_MS = 5 * 60_000;

/**
 * Keeps this browser and the account agreed on what day it is: the time zone
 * goes up from the device, and the hour the day ends at comes down from the
 * account unless it was picked here (lib/day-end.ts). The Claude connector
 * dates everything by the same two.
 *
 * Renders nothing and never complains: signed out it does nothing at all, and
 * a failed read or write is tried again on the next look.
 */
export default function ClockSync() {
  const [prefs] = usePreferences();
  // Signing in is a route change and not a load, so leaving these pages is
  // when there is first an account to ask.
  const signingIn = (usePathname() ?? '').startsWith('/auth');

  useEffect(() => {
    if (signingIn) return;
    let last = Date.now();
    void syncDayEnd(db);
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < RECHECK_MS) return;
      last = Date.now();
      void syncDayEnd(db);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [signingIn]);

  useEffect(() => {
    if (dayEndUnsent()) void syncDayEnd(db);
  }, [prefs.dayEndingHour]);

  return null;
}
