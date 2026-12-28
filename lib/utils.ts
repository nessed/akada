// ---- Time / date helpers

/**
 * Now, pulled back into the day it still belongs to. Someone who ends their
 * day at 6am and is still reading at 2am on Monday is working on Sunday — so
 * it is still Sunday's date, and still the week Sunday closes.
 */
function logicalNow(): Date {
  return pulledBack(new Date());
}

/**
 * The hour, 0 to 11, the reader's day ends at, if they moved it past
 * midnight. Zero on the server, and whenever nothing sensible is stored.
 */
export function dayEndingHour(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const stored = JSON.parse(window.localStorage.getItem('akada.preferences.v1') || '{}');
    const cutoff = Number(stored.dayEndingHour);
    if (Number.isFinite(cutoff) && cutoff > 0 && cutoff <= DAY_ENDING_HOUR_MAX) return cutoff;
  } catch { /* a normal calendar day is a safe fallback */ }
  return 0;
}

/** An instant moved back by the reader's late-night cutoff, if they set one. */
function pulledBack(instant: Date): Date {
  const date = new Date(instant);
  const cutoff = dayEndingHour();
  if (cutoff > 0) date.setHours(date.getHours() - cutoff);
  return date;
}

/**
 * The day a stored instant belongs to, by the same rule as `isoDate()`: a
 * reading finished at 1am by someone whose day ends at 4am was finished on the
 * day before, as far as anything that counts days is concerned. On the server
 * it is the plain calendar day.
 */
export function logicalDateOf(instant: Date): string {
  return isoDate(pulledBack(instant));
}

export function isoDate(d?: Date): string {
  // Explicit dates are calendar dates (calendar grids / due dates). The
  // implicit "today" honors the user's chosen late-night day boundary.
  const date = d ? new Date(d) : logicalNow();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * The reader's day as a Date, set at noon so calendar arithmetic on it never
 * slips back across their cutoff. `new Date()` is the wall clock: at 3am for
 * someone whose day ends at 8, it is already tomorrow, and "tomorrow" worked
 * out from it is the day after that.
 */
export function logicalToday(): Date {
  return new Date(isoDate() + 'T12:00:00');
}

/**
 * The instant the reader's day `iso` begins: midnight, or the hour they
 * moved the end of the day to. A day ending at 11am starts at 11am.
 */
export function dayStartsAt(iso: string): number {
  const d = new Date(iso + 'T00:00:00');
  d.setHours(dayEndingHour());
  return d.getTime();
}

/**
 * "Spring 2026" / "Fall 2026"-style label from a date. Mirrors the season
 * cutoffs supabase/schema.sql uses when guessing a label for a semester
 * migrated from before semesters had names of their own.
 */
/**
 * A calendar date moved by whole days. Anchored at noon, so a daylight-saving
 * change cannot move it onto the day before or after.
 */
export function addDays(iso: string, days: number): string {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return isoDate(d);
}

/** The Monday of the week a calendar date falls in. */
export function mondayOf(iso: string): string {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoDate(d);
}

export function seasonLabel(d: Date = new Date()): string {
  const month = d.getMonth(); // 0-11
  const season = month <= 4 ? 'Spring' : month <= 7 ? 'Summer' : 'Fall';
  return `${season} ${d.getFullYear()}`;
}

export function startOfWeek(d?: Date): Date {
  // Monday as start of week. Like isoDate, an implicit "now" is the logical
  // day rather than the wall clock: the week has to turn over when the
  // reader's day does, or a late night rolls their week over underneath them.
  const date = d ? new Date(d) : logicalNow();
  date.setHours(0, 0, 0, 0);
  const day = date.getDay();
  const diff = (day + 6) % 7;
  date.setDate(date.getDate() - diff);
  return date;
}

export function endOfWeek(d?: Date): Date {
  const start = startOfWeek(d);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  return end;
}

export function daysAgo(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() - n);
  return r;
}

export function formatHHMMSS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/** A running clock: "04:07", or "1:04:07" once it passes the hour. */
export function clockFace(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function formatHours(totalSeconds: number, digits = 1): string {
  const hrs = totalSeconds / 3600;
  return hrs.toFixed(digits);
}

// "1h 30m" / "30m" / "1h"
/** "1 hour", "2 hours", "2.5 hours". */
export function hourCount(hours: number): string {
  return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}

export function formatHM(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatRelativeDate(iso: string): string {
  const today = isoDate();
  // Yesterday is the reader's yesterday: between midnight and a late cutoff,
  // the calendar's yesterday is the day that is still today.
  const yesterday = addDays(today, -1);
  if (iso === today) return 'Today';
  if (iso === yesterday) return 'Yesterday';
  const date = new Date(iso + 'T00:00:00');
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function daysBetween(a: string, b: string): number {
  const da = new Date(a + 'T00:00:00').getTime();
  const db = new Date(b + 'T00:00:00').getTime();
  return Math.round((db - da) / (1000 * 60 * 60 * 24));
}

// "Today" / "Tomorrow" / "Xd overdue" / "In Xd" / "Apr 27"
export type DueCategory = 'overdue' | 'today' | 'tomorrow' | 'upcoming';

export interface DueLabel {
  text: string;
  tone: 'warn' | 'now' | 'soon' | 'far';
  category: DueCategory;
  days: number;
  formattedDate: string;
}
export function dueLabel(dueDate: string | null, today = isoDate()): DueLabel | null {
  if (!dueDate || !isIsoDate(dueDate)) return null;
  const days = daysBetween(today, dueDate);
  const d = new Date(dueDate + 'T00:00:00');
  const formattedDate = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  if (days < 0) {
    return {
      text: `${-days}d overdue`,
      tone: 'warn',
      category: 'overdue',
      days,
      formattedDate,
    };
  }
  if (days === 0) {
    return {
      text: 'Today',
      tone: 'now',
      category: 'today',
      days,
      formattedDate,
    };
  }
  if (days === 1) {
    return {
      text: 'Tomorrow',
      tone: 'soon',
      category: 'tomorrow',
      days,
      formattedDate,
    };
  }
  if (days < 7) {
    return {
      text: `In ${days}d`,
      tone: 'soon',
      category: 'upcoming',
      days,
      formattedDate,
    };
  }
  return {
    text: formattedDate,
    tone: 'far',
    category: 'upcoming',
    days,
    formattedDate,
  };
}

// ---- Color helpers

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

export function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Muted pastel notebook palette, each entry pairs a strong color with a soft tint
// used for backgrounds, badges, and timer gradients.
export interface Pastel {
  name: string;
  value: string;
  /**
   * The daylight wash. This is the value a course record stores, and it is
   * what the colour picker shows, but nothing should paint with it directly,
   * see `token` and resolveTint below.
   */
  tint: string;
  /**
   * The same wash as a custom property. globals.css carries the daylight
   * value and NIGHT_TOKENS in lib/preferences.ts swaps in the dark one, so
   * anything that fills with the token follows the paper the reader chose
   * while `value`, the colour the course owns, stays the same object.
   */
  token: string;
}

export const PASTEL_PALETTE: Pastel[] = [
  { name: 'Sage', value: '#A8B89B', tint: '#E9EEE3', token: 'var(--sage-tint)' },
  { name: 'Rose', value: '#D4A5A5', tint: '#F1E2E2', token: 'var(--rose-tint)' },
  { name: 'Lavender', value: '#B5A8C9', tint: '#E8E2F0', token: 'var(--lav-tint)' },
  { name: 'Peach', value: '#E2B594', tint: '#F4E1D2', token: 'var(--peach-tint)' },
  { name: 'Sky', value: '#A8BCC9', tint: '#E2EAEF', token: 'var(--sky-tint)' },
  { name: 'Clay', value: '#C99B7E', tint: '#EFDDCD', token: 'var(--clay-tint)' },
  { name: 'Butter', value: '#D9C58C', tint: '#F1E9C9', token: 'var(--butter-tint)' },
  { name: 'Mint', value: '#9FC1B0', tint: '#DCEAE2', token: 'var(--mint-tint)' },
  { name: 'Slate', value: '#9AA3AB', tint: '#DEE2E6', token: 'var(--slate-tint)' },
  { name: 'Mauve', value: '#B89BAA', tint: '#E8DCE3', token: 'var(--mauve-tint)' },
];

/**
 * The wash to fill with for a course, in the light the reader is working in.
 *
 * A course record stores a daylight hex in its `tint` column, written when the
 * colour was picked. Painting with that hex directly is what broke the night
 * paper: the wash stayed a near-white while `--ink` became cream, so every
 * course chip, the play button on a course card and the week's challenge were
 * pale blocks with invisible writing on them. The stored hex is therefore only
 * ever used to recognise which pastel was meant; what comes back is that
 * pastel's custom property, which the night tone already redefines.
 *
 * A colour that is not one of the ten is washed with its own alpha instead, so
 * it composites over whichever paper is underneath rather than over an assumed
 * white one.
 */
export function resolveTint(color: string, storedTint?: string | null): string {
  const lower = (color || '').toLowerCase();
  const byColor = PASTEL_PALETTE.find((p) => p.value.toLowerCase() === lower);
  if (byColor) return byColor.token;
  if (storedTint) {
    const stored = storedTint.toLowerCase();
    const byTint = PASTEL_PALETTE.find((p) => p.tint.toLowerCase() === stored);
    if (byTint) return byTint.token;
    // A wash nobody in the app can currently pick. Left alone rather than
    // guessed at, since it is the only record of what was chosen.
    return storedTint;
  }
  return color ? rgba(color, 0.22) : 'var(--bg-tint)';
}

// ---- Aggregation helpers

import type { Session } from './data';
import { clampSessionSeconds, isLoggableDuration } from './session-safety';
import { isIsoDate } from './planner-safety';
import { DAY_ENDING_HOUR_MAX } from './student-day';

export function totalSeconds(sessions: Session[]): number {
  return sessions.reduce((acc, s) => acc + clampSessionSeconds(s.durationSeconds), 0);
}

export function sessionsForDate(sessions: Session[], date: string): Session[] {
  return sessions.filter((s) => s.date === date && isLoggableDuration(s.durationSeconds));
}

export function sessionsThisWeek(sessions: Session[]): Session[] {
  const start = isoDate(startOfWeek());
  const end = isoDate(endOfWeek());
  return sessions.filter(
    (s) => s.date >= start && s.date <= end && isLoggableDuration(s.durationSeconds),
  );
}

/** Up to two initials from a display name, uppercased, or '' with nothing to read. */
export function initialsFor(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function lastSeenByCourse(sessions: Session[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const s of sessions.filter((session) => isLoggableDuration(session.durationSeconds))) {
    if (!map[s.courseId] || s.date > map[s.courseId]) map[s.courseId] = s.date;
  }
  return map;
}
