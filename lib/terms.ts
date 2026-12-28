/**
 * The university's terms: when each one runs, which ones are still ahead, and
 * whether the active one has started or finished. Settings and onboarding
 * offer terms from here, and Today reads the phase so a finished term stops
 * asking for hours.
 */

export type Season = 'Spring' | 'Summer' | 'Fall';

export interface Term {
  /** "Spring 2027", which is also what the semester is called. */
  label: string;
  start: string;
  end: string;
}

/**
 * The newest term with a course catalog, and the one the public pages name.
 * Its list is wired up in `lib/catalog/search.ts`.
 */
export const CATALOG_TERM = 'Spring 2027';

/** Dates the registrar has published. Add a term's here when they come out. */
const PUBLISHED: Record<string, { start: string; end: string }> = {
  'Fall 2026': { start: '2026-08-31', end: '2026-12-18' },
  'Spring 2027': { start: '2027-01-11', end: '2027-05-14' },
};

/** Roughly when each season runs, for a term nobody has published dates for. */
const SHAPES: { season: Season; start: string; end: string }[] = [
  { season: 'Spring', start: '01-11', end: '05-14' },
  { season: 'Summer', start: '06-01', end: '08-13' },
  { season: 'Fall', start: '08-31', end: '12-18' },
];

function termsOf(year: number): Term[] {
  return SHAPES.map(({ season, start, end }) => {
    const label = `${season} ${year}`;
    return { label, ...(PUBLISHED[label] ?? { start: `${year}-${start}`, end: `${year}-${end}` }) };
  });
}

/** The next `count` terms not yet over on `today`, the one under way first. */
export function upcomingTerms(today: string, count = 3): Term[] {
  const out: Term[] = [];
  for (let year = Number(today.slice(0, 4)); out.length < count; year += 1) {
    out.push(...termsOf(year).filter((term) => term.end >= today));
  }
  return out.slice(0, count);
}

/**
 * The term to offer a reader whose active one is `activeLabel`: the first
 * still running or ahead that they are not already in.
 */
export function nextTerm(today: string, activeLabel?: string | null): Term {
  const [first, second] = upcomingTerms(today, 2);
  return first.label === termLabelOf(activeLabel) ? second : first;
}

/**
 * Where a day falls against a semester's own dates. `undated` is a semester
 * with an end missing, which can never be said to be over. The last day is
 * still the term.
 */
export type TermPhase = 'undated' | 'before' | 'during' | 'after';

export function termPhase(
  semester: { startDate: string | null; endDate: string | null } | null | undefined,
  today: string,
): TermPhase {
  if (!semester?.endDate) return 'undated';
  if (today > semester.endDate) return 'after';
  if (semester.startDate && today < semester.startDate) return 'before';
  return semester.startDate ? 'during' : 'undated';
}

/** How far through a term `today` is. Null unless the term is under way. */
export interface TermProgress {
  week: number;
  weeks: number;
  day: number;
  days: number;
  daysLeft: number;
}

export function termProgress(
  semester: { startDate: string | null; endDate: string | null } | null | undefined,
  today: string,
): TermProgress | null {
  if (termPhase(semester, today) !== 'during' || !semester?.startDate || !semester.endDate) return null;
  // Both ends count: the first day is day 1 and the last is the last.
  const days = daysApart(semester.startDate, semester.endDate) + 1;
  const day = daysApart(semester.startDate, today) + 1;
  return {
    week: Math.ceil(day / 7),
    weeks: Math.ceil(days / 7),
    day,
    days,
    daysLeft: days - day,
  };
}

/**
 * What is wrong with a pair of semester dates, in the words the form shows,
 * or null when they can be saved. A year is longer than any term, so a longer
 * one is a wrong year picked in the calendar.
 */
export function termDatesProblem(startDate: string, endDate: string): string | null {
  if (!startDate || !endDate) return 'Choose a start date and an end date.';
  if (endDate <= startDate) return 'The end date must be after the start date.';
  if (daysApart(startDate, endDate) > 366) return 'A semester cannot be longer than a year. Check the dates.';
  return null;
}

/** The season and year in a semester's name, however the reader wrote it. */
export function termLabelOf(label: string | null | undefined): string | null {
  const season = label?.match(/spring|summer|fall/i)?.[0].toLowerCase();
  const year = label?.match(/\b20\d\d\b/)?.[0];
  return season && year ? `${season[0].toUpperCase()}${season.slice(1)} ${year}` : null;
}

function daysApart(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

/** "11 Jan to 14 May" */
export function termRange({ start, end }: Pick<Term, 'start' | 'end'>): string {
  const day = (iso: string) =>
    new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${day(start)} to ${day(end)}`;
}

/**
 * How the app should treat the active semester today.
 *
 * - `on`: business as usual. Also a semester with no dates, and one past its
 *   end that still has dated work ahead (an exam the calendar put after the
 *   last day), since a printed date does not outrank the reader's own list.
 * - `before`: it has not started. Nothing is owed yet, so goals rest.
 * - `between`: it is over and nothing dated is left in it. Goals, overdue
 *   work and recall rest until the next term starts.
 */
export type TermStanding = 'on' | 'before' | 'between';

export function termStanding(
  semester: { startDate: string | null; endDate: string | null } | null | undefined,
  tasks: { completed: boolean; dueDate: string | null }[],
  today: string,
): TermStanding {
  const phase = termPhase(semester, today);
  if (phase === 'before') return 'before';
  if (phase !== 'after') return 'on';
  return tasks.some((t) => !t.completed && t.dueDate && t.dueDate >= today) ? 'on' : 'between';
}

/** The courses with their weekly goals at rest, for a term that is not on. */
export function atRest<T extends { weeklyGoalHours: number }>(courses: T[], standing: TermStanding): T[] {
  return standing === 'on' ? courses : courses.map((c) => ({ ...c, weeklyGoalHours: 0 }));
}
