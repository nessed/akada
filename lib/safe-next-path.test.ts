import assert from 'node:assert/strict';
import test from 'node:test';
import { safeNextPath } from './safe-next-path';

test('nothing that leaves the site is kept', () => {
  const decoded = new URLSearchParams('next=/%09/evil.com').get('next');
  for (const raw of [
    decoded, '/\n/evil.com', '//evil.com', '/\\evil.com', '/\t\\evil.com', '/.//evil.com', '/..//evil.com',
    'https://evil.com', 'https://here.invalid/dashboard', 'javascript:alert(1)', 'dashboard', '', null, undefined,
  ]) {
    assert.equal(safeNextPath(raw), null, JSON.stringify(raw));
  }
});

test('a path on the site is kept whole', () => {
  for (const path of ['/dashboard?x=1', '/auth/reset', '/settings?start=term#term', '/api/mcp/authorize?redirect_uri=https%3A%2F%2Fclaude.ai%2Fcb&scope=a%20b']) {
    assert.equal(safeNextPath(path), path);
  }
});
