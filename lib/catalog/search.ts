import type { CatalogCourse } from './types';
import { CATALOG_TERM, termLabelOf } from '@/lib/terms';

/**
 * The catalogs, by the term they belong to. A new term is one line here, plus
 * `CATALOG_TERM` in `lib/terms.ts` (see `scripts/build-catalog.py`).
 *
 * Each is its own chunk, fetched when the add-course sheet opens and only for
 * the term being added to, so a few hundred courses never sit in the initial
 * bundle.
 */
const CATALOGS: Record<string, () => Promise<CatalogCourse[]>> = {
  'Fall 2026': () => import('./fall-2026').then((m) => m.FALL_2026),
  'Spring 2027': () => import('./spring-2027').then((m) => m.SPRING_2027),
};

/**
 * The catalog for a semester, by its name. A term with no list of its own
 * searches the newest one for codes, titles and credits, but not sections:
 * another term's teacher and timetable on a course are wrong, not close.
 */
export async function loadCatalog(semesterLabel?: string | null): Promise<CatalogCourse[]> {
  const term = termLabelOf(semesterLabel);
  const own = term ? CATALOGS[term] : undefined;
  if (own) return own();
  const newest = await CATALOGS[CATALOG_TERM]();
  return semesterLabel ? newest.map(({ sections: _sections, ...course }) => course) : newest;
}

export const MAX_CATALOG_RESULTS = 5;

/** "CS 200" / "cs-200" / "cs200" all collapse to "cs200" for comparison. */
export function normalizeCode(value: string): string {
  return value.toLowerCase().replace(/[\s-]/g, '');
}

function normalize(value: string): string {
  return value.toLowerCase().trim().replace(/\s+/g, ' ');
}

/**
 * The courses with exactly these codes, by `normalizeCode`. The semester's own
 * list is read first; a code it does not have is looked for in the other
 * terms' lists, since a course keeps its title when it skips a term.
 */
export async function findByCode(
  codes: string[],
  semesterLabel?: string | null,
): Promise<Map<string, CatalogCourse>> {
  const wanted = new Set(codes.map(normalizeCode).filter(Boolean));
  const found = new Map<string, CatalogCourse>();
  const lists = [() => loadCatalog(semesterLabel), ...Object.values(CATALOGS).reverse()];
  for (const load of lists) {
    if (found.size === wanted.size) break;
    for (const course of await load()) {
      const key = normalizeCode(course.code);
      if (wanted.has(key) && !found.has(key)) found.set(key, course);
    }
  }
  return found;
}

/**
 * Ranked catalog search. Lower score sorts first:
 *   0  exact course-code match
 *   1  course-code prefix
 *   2  title starts with the query
 *   3  anything else matching title or department
 * Ties break on code so results don't jitter between keystrokes.
 */
export function searchCatalog(
  catalog: CatalogCourse[],
  rawQuery: string,
  limit = MAX_CATALOG_RESULTS,
): CatalogCourse[] {
  const query = normalize(rawQuery);
  if (query.length < 2) return [];

  const codeQuery = normalizeCode(query);

  const scored: { course: CatalogCourse; score: number }[] = [];

  for (const course of catalog) {
    const code = normalizeCode(course.code);
    const title = normalize(course.title);
    const department = normalize(course.department ?? '');

    let score: number | null = null;

    if (code === codeQuery) score = 0;
    else if (code.startsWith(codeQuery)) score = 1;
    else if (title.startsWith(query)) score = 2;
    else if (title.includes(query) || department.includes(query)) score = 3;

    if (score !== null) scored.push({ course, score });
  }

  scored.sort((a, b) => a.score - b.score || a.course.code.localeCompare(b.course.code));
  return scored.slice(0, limit).map((entry) => entry.course);
}
