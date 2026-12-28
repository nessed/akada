import { cleanText, isIsoDate } from './planner-safety';
import { termLabelOf, termPhase, upcomingTerms, type Term } from './terms';
import { seasonLabel } from './utils';

/**
 * Which term new courses go into when Claude adds them (add_courses).
 *
 * The app settles this by asking: onboarding picks a term before the first
 * course, and Settings starts the next one. The connector has no such screen,
 * so the rule is here. An Akada with no courses is set to the term the student
 * names, or else the one running or coming next, which is what onboarding has
 * chosen before its term step is reached. A term with courses in it is the
 * student's term and stays the one the app shows.
 */

export interface StoredTerm {
  id: string;
  label: string;
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
}

/** A term as the student named it. Dates come in pairs or not at all. */
export interface NamedTerm {
  label: string;
  start?: string;
  end?: string;
}

export type TermPlan =
  /** A term they have. `patch` is what its row still needs; `activate` when the app is not on it yet. */
  | { kind: 'use'; term: StoredTerm; patch: { label: string; start_date: string; end_date: string } | null; activate: boolean }
  | { kind: 'create'; label: string; start: string; end: string }
  | { kind: 'refuse'; message: string };

const TERM_LABEL_MAX = 60;
/** A year, with room for one that runs a little over. */
const LONGEST_TERM_DAYS = 400;

const refuse = (message: string): TermPlan => ({ kind: 'refuse', message: `${message} Nothing was added.` });
const spaced = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** The same term under two spellings: "Spring 2027", "spring semester 2027". */
export function sameTerm(a: string, b: string): boolean {
  const known = termLabelOf(a);
  return spaced(a) === spaced(b) || (known !== null && known === termLabelOf(b));
}

/** The term by this name in Akada's own list (LUMS dates), if it is not over. */
function listedTerm(label: string, today: string): Term | undefined {
  const known = termLabelOf(label);
  return upcomingTerms(today, 6).find((term) => term.label === known);
}

/**
 * Whether a term was given dates that are not LUMS's, which is a student
 * somewhere else, whose codes mean something else in the LUMS course list.
 */
export function isElsewhere(named: NamedTerm | undefined, today: string): boolean {
  if (!named?.start || !named.end) return false;
  const listed = listedTerm(named.label, today);
  return listed?.start !== named.start || listed.end !== named.end;
}

/** The dates to file a named term under, or why they will not do. */
function datesFor(named: NamedTerm, today: string): { start: string; end: string } | { problem: string } {
  const { start, end } = named;
  if (!start && !end) {
    const listed = listedTerm(named.label, today);
    return listed ?? { problem: `Akada does not know when ${named.label} runs. Ask the student for the first day of classes and the last day of exams, and send both in \`term\`.` };
  }
  if (!isIsoDate(start) || !isIsoDate(end)) return { problem: 'A term needs both its start and its end, as YYYY-MM-DD.' };
  if (end < start) return { problem: `That term ends (${end}) before it starts (${start}). Check the dates.` };
  if (end < today) return { problem: `That term ended on ${end}. Check the year.` };
  if (days(start, end) > LONGEST_TERM_DAYS || days(today, start) > LONGEST_TERM_DAYS) {
    return { problem: `${start} to ${end} is too long or too far off for a term. Check the year.` };
  }
  return { start, end };
}

/**
 * The blank term the app makes when something needs one before setup has
 * run: a season off the calendar and no dates. Nobody chose it.
 */
function isPlaceholder(term: StoredTerm): boolean {
  return !term.startDate && !term.endDate && sameTerm(term.label, seasonLabel(new Date(term.createdAt)));
}

export function planTerm({
  today,
  active,
  activeHasCourses,
  terms,
  named: asked,
}: {
  today: string;
  active: StoredTerm | null;
  activeHasCourses: boolean;
  /** Every term the student has. */
  terms: StoredTerm[];
  named?: NamedTerm;
}): TermPlan {
  const named = asked && { ...asked, label: cleanText(asked.label, TERM_LABEL_MAX) };
  const stay = (term: StoredTerm): TermPlan => ({ kind: 'use', term, patch: null, activate: term.id !== active?.id });
  const owned = (label: string) => terms.find((term) => term.id !== active?.id && sameTerm(term.label, label));
  const undated = (term: StoredTerm) => !term.startDate && !term.endDate;

  if (active && activeHasCourses) {
    if (!named) return stay(active);
    if (!sameTerm(named.label, active.label)) {
      const until =
        termPhase(active, today) === 'after' ? `, which ended on ${active.endDate}` : active.endDate ? `, until ${active.endDate}` : '';
      return {
        kind: 'refuse',
        message: `The student is still in ${active.label}${until}, with courses in it. Nothing was added. They start the next term in Akada: Settings, Semester, Start new semester. Then send this again. If these courses belong in ${active.label}, send it without \`term\`.`,
      };
    }
    // A term that never got dates takes the ones given. Dates it has are kept.
    if (!undated(active) || (!named.start && !named.end)) return stay(active);
    const dates = datesFor(named, today);
    if ('problem' in dates) return refuse(dates.problem);
    return { kind: 'use', term: active, patch: { label: active.label, start_date: dates.start, end_date: dates.end }, activate: false };
  }

  if (named) {
    const same = active && sameTerm(named.label, active.label);
    if (same && !named.start && !named.end && !undated(active)) return stay(active);
    const other = owned(named.label);
    if (other && active) {
      return refuse(`${other.label} is one of the student’s terms, but Akada is on ${active.label}. To add to ${active.label}, send this without \`term\`.`);
    }
    if (other && !undated(other)) return stay(other);
    const dates = datesFor(named, today);
    if ('problem' in dates) return refuse(dates.problem);
    const row = active ?? other;
    if (!row) return { kind: 'create', label: named.label, start: dates.start, end: dates.end };
    return {
      kind: 'use',
      term: row,
      patch: { label: same || other ? row.label : named.label, start_date: dates.start, end_date: dates.end },
      activate: !active,
    };
  }

  const [current] = upcomingTerms(today, 1);
  if (active) {
    // Nothing is in it. A term the student named and dated is left as it is;
    // a blank or finished one is the slot the current term goes into.
    const spent = isPlaceholder(active) || termPhase(active, today) === 'after';
    if (!spent || owned(current.label)) return stay(active);
    return { kind: 'use', term: active, patch: { label: current.label, start_date: current.start, end_date: current.end }, activate: false };
  }
  const other = owned(current.label);
  return other ? stay(other) : { kind: 'create', label: current.label, start: current.start, end: current.end };
}
