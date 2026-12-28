import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pagesTyped } from './pages-typed';

test('a page range is counted, both ends in', () => {
  assert.equal(pagesTyped('3-46'), 44);
  assert.equal(pagesTyped('7-7'), 1);
  assert.equal(pagesTyped('38'), 38);
});

test('what cannot be read as pages is left blank', () => {
  for (const text of ['', '-', '3-', '46-3', '0']) assert.equal(pagesTyped(text), null);
});
