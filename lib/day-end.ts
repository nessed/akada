'use client';

import type { DataProvider } from './data';
import { readPreferences, updatePreferences } from './preferences';
import { deviceTimeZone } from './student-day';

/**
 * Where "my day ends at" is kept: on the account, with a copy in this
 * browser's preferences so every date can be worked out without a read.
 *
 * The browser's copy used to be the only one that counted, and each browser
 * wrote its own over the account's, so signing in on a new laptop put the
 * account back to midnight. Now a browser only sends an hour the student
 * picked on it, and otherwise takes the account's.
 */

/** Whether this browser's hour is still to be sent, or agrees with the account. */
type DayEndState = 'unsent' | 'synced' | null;

const STATE_KEY = 'akada.dayEnd.v1';

function readState(): DayEndState {
  try {
    const value = window.localStorage.getItem(STATE_KEY);
    return value === 'unsent' || value === 'synced' ? value : null;
  } catch {
    return null;
  }
}

function writeState(state: 'unsent' | 'synced') {
  try {
    window.localStorage.setItem(STATE_KEY, state);
  } catch {
    // Private mode: nothing is remembered, and the account's hour wins.
  }
}

/** The hour picked in Settings. Kept here at once, sent by ClockSync. */
export function chooseDayEnd(hour: number): void {
  writeState('unsent');
  updatePreferences({ dayEndingHour: hour });
}

/** Whether there is a pick here the account has not had yet. */
export function dayEndUnsent(): boolean {
  return readState() === 'unsent';
}

/**
 * Whose hour stands. `state` is null in a browser that has not been through
 * this before. One of those holding an hour past midnight has had it picked
 * there, and an account at midnight was most likely put there by the old
 * overwriting, so the pick is sent up.
 */
export function settleDayEnd({
  account,
  local,
  state,
}: {
  account: number;
  local: number;
  state: DayEndState;
}): { send: number } | { take: number } {
  if (state === 'unsent') return { send: local };
  if (state === null && local > 0 && account === 0) return { send: local };
  return { take: account };
}

type Clock = Pick<DataProvider, 'readDayEnd' | 'recordClock'>;

async function syncOnce(db: Clock): Promise<void> {
  const timeZone = deviceTimeZone();
  const account = await db.readDayEnd();
  // Read after the wait: the student may have picked an hour meanwhile.
  const local = readPreferences().dayEndingHour;
  if (account === null) {
    await db.recordClock({ timeZone });
    return;
  }
  const settled = settleDayEnd({ account, local, state: readState() });
  if ('send' in settled) {
    await db.recordClock({ timeZone, dayEndingHour: settled.send });
    // Picked again while that was on its way: the next sync sends it.
    if (readPreferences().dayEndingHour === settled.send) writeState('synced');
    return;
  }
  if (settled.take !== local) updatePreferences({ dayEndingHour: settled.take });
  writeState('synced');
  await db.recordClock({ timeZone });
}

let queue: Promise<void> = Promise.resolve();

/** One at a time, so an early read can never land on top of a later pick. */
export function syncDayEnd(db: Clock): Promise<void> {
  queue = queue.then(() => syncOnce(db)).catch(() => {});
  return queue;
}
