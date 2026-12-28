import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { nameOnly, screenName } from './screen-name';

const sent = (url: string) => nameOnly({ type: 'pageview' as const, url })?.url ?? null;

test('a course page is counted as a course page, never as which course', () => {
  assert.equal(screenName('/courses/9f1c2d3e-0000-4000-8000-1234567890ab'), '/courses/[course]');
  assert.equal(screenName('/courses/MATH%20101/'), '/courses/[course]');
  assert.equal(sent('https://akada.app/courses/%5Bcourse%5D'), 'https://akada.app/courses/[course]');
});

test('the query and the hash never leave', () => {
  assert.equal(sent('https://akada.app/notes?note=abc#integrals'), 'https://akada.app/notes');
  assert.equal(sent('https://akada.app/notes/quiz?id=abc'), 'https://akada.app/notes/quiz');
  assert.equal(sent('https://akada.app/?code=secret'), 'https://akada.app/');
});

test('sign-in, the api and the connect page send nothing at all', () => {
  for (const path of ['/auth', '/auth/reset', '/auth/callback', '/auth/check-email', '/api/mcp', '/api/mcp/authorize', '/claude']) {
    assert.equal(screenName(path), null, path);
    assert.equal(sent(`https://akada.app${path}?token=x`), null, path);
  }
});

test('an address that is not a screen is not counted', () => {
  for (const path of ['', null, '/ali', '/courses/a/b', '/stamps', '/notes/abc']) assert.equal(screenName(path), null);
  assert.equal(sent('not an address'), null);
});

test('only page views are sent', () => {
  assert.equal(nameOnly({ type: 'event', url: 'https://akada.app/stats' }), null);
});

/* A new page is either counted or left out by name, never forgotten. */
test('every page in the app is accounted for', () => {
  const app = join(__dirname, '..', 'app');
  const pages = readdirSync(app, { recursive: true, encoding: 'utf8' })
    .filter((file) => /(^|[\\/])page\.tsx$/.test(file))
    .map((file) => `/${file.replace(/\\/g, '/').replace(/\/?page\.tsx$/, '')}`);
  const quiet = pages.filter((path) => !screenName(path)).sort();
  assert.deepEqual(quiet, ['/auth', '/auth/check-email', '/auth/reset', '/claude']);
});
