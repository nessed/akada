import type { RecallSource, RecallVerdict } from '../data';
import { daysBetween } from '../utils';

/**
 * How recall says when, in a sentence: "yesterday", "4 days
 * ago", "on Thursday", "on Oct 2". Written out rather than dated, because a
 * card that says a reading was finished "Sep 16" makes the reader do the
 * arithmetic the app already did.
 */

export function daysAgoWords(iso: string, today: string): string {
  const n = daysBetween(iso, today);
  if (n <= 0) return 'today';
  if (n === 1) return 'yesterday';
  if (n < 7) return `${n} days ago`;
  if (n < 14) return 'a week ago';
  if (n < 60) return `${Math.floor(n / 7)} weeks ago`;
  return 'a while ago';
}

export function whenWords(iso: string, today: string): string {
  const n = daysBetween(today, iso);
  if (n <= 0) return 'today';
  if (n === 1) return 'tomorrow';
  const date = new Date(iso + 'T12:00:00');
  if (n < 7) return `on ${date.toLocaleDateString(undefined, { weekday: 'long' })}`;
  return `on ${date
    .toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}

/** The button that sends the reader back to the material after it slipped. */
export function studyWords(source: RecallSource): string {
  switch (source) {
    case 'reading':
      return 'Read it again';
    case 'step':
    case 'task':
      return 'Work on it';
    default:
      return 'Study it';
  }
}

/**
 * The three answers, as the buttons say them. `clear`, `hazy` and `gone`
 * stay the data and the summary words ("2 clear · 1 hazy" on a course's
 * standing line); what a reader taps reads as an answer to the question the
 * card just asked.
 */
export const VERDICT_WORDS: Record<RecallVerdict, string> = {
  clear: 'Got it',
  hazy: 'Roughly',
  gone: 'Blank',
};

/** What each answer means, for a screen reader and a pointer's title. */
export const VERDICT_MEANING: Record<RecallVerdict, string> = {
  clear: 'Got it: you remembered it',
  hazy: 'Roughly: you remembered part of it',
  gone: 'Blank: you did not remember it',
};

/**
 * The card's question, which is also the whole explanation of recall: when
 * the thing was finished, and what to give back without looking. "You
 * finished Mankiw Ch 2 two days ago. Without looking, what was it
 * about?" The thing itself is returned apart so it can be set in ink.
 */
export function recallQuestion(
  state: { source: RecallSource; prompt: string; origin: string },
  today: string,
): { lead: string; thing: string; tail: string } {
  // Spelled out in a sentence, the way anybody would say it aloud.
  const when = daysAgoWords(state.origin, today).replace(
    /^(\d) days ago$/,
    (_, n: string) => `${['', '', 'two', 'three', 'four', 'five', 'six'][Number(n)]} days ago`,
  );
  switch (state.source) {
    case 'reading':
      return {
        lead: 'You finished ',
        thing: state.prompt,
        tail: ` ${when}. Without looking, what was it about?`,
      };
    case 'task':
    case 'step':
      return {
        lead: 'You finished ',
        thing: state.prompt,
        tail: ` ${when}. Without looking, could you do it again?`,
      };
    default:
      return {
        lead: `You saved this ${when}: `,
        thing: state.prompt,
        tail: '. Can you answer it without your notes?',
      };
  }
}
