import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCourseInput } from './index';
import { loadCatalog, searchCatalog } from './search';

test('each term searches its own list', async () => {
  const [fall, spring] = await Promise.all([loadCatalog('Fall 2026'), loadCatalog('Spring 2027')]);
  assert.notEqual(fall, spring);
  const econometrics = searchCatalog(spring, 'econ 330')[0];
  assert.equal(econometrics.code, 'ECON 330');
  assert.ok((econometrics.sections?.length ?? 0) > 0);
});

test('a term with no list borrows the names, never another term’s sections', async () => {
  const summer = await loadCatalog('Summer 2027');
  assert.ok(summer.length > 0);
  assert.ok(summer.every((c) => c.sections === undefined));
  // The shared list itself is left whole.
  assert.ok((await loadCatalog()).some((c) => c.sections));
});

test('no code is listed twice, and every course has a title', async () => {
  for (const term of ['Fall 2026', 'Spring 2027']) {
    const list = await loadCatalog(term);
    assert.equal(new Set(list.map((c) => c.code)).size, list.length);
    assert.ok(list.every((c) => c.title.trim()));
  }
});

test('a typed code is read off the front or the end of a course', () => {
  assert.deepEqual(parseCourseInput('CS2001 Data Structures'), { code: 'CS 2001', name: 'Data Structures' });
  assert.deepEqual(parseCourseInput('Probability and Statistics MT2005'), { code: 'MT 2005', name: 'Probability and Statistics' });
  assert.deepEqual(parseCourseInput('Islamic Studies (SS 1012)'), { code: 'SS 1012', name: 'Islamic Studies' });
  assert.deepEqual(parseCourseInput('india, 1857 to 1947'), { code: '', name: 'india, 1857 to 1947' });
  assert.deepEqual(parseCourseInput('World War 2'), { code: '', name: 'World War 2' });
  assert.deepEqual(parseCourseInput('Organic Chemistry'), { code: '', name: 'Organic Chemistry' });
});
