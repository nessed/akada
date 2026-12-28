import assert from 'node:assert/strict';
import { test } from 'node:test';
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
