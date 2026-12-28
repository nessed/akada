import assert from 'node:assert/strict';
import { test } from 'node:test';
import nextConfig from '../next.config.js';

async function policy(): Promise<Record<string, string>> {
  const [{ headers }] = await nextConfig.headers();
  const csp = headers.find(({ key }: { key: string }) => key === 'Content-Security-Policy')?.value ?? '';
  return Object.fromEntries(csp.split('; ').map((part: string) => [part.split(' ')[0], part.slice(part.indexOf(' ') + 1)]));
}

test('a page can load no picture from another site, which is how a note would leak', async () => {
  assert.equal((await policy())['img-src'], "'self' data:");
});

test('no request says which page it was made from', async () => {
  const [{ headers }] = await nextConfig.headers();
  const referrer = headers.find(({ key }: { key: string }) => key === 'Referrer-Policy');
  assert.equal(referrer?.value, 'strict-origin');
});

test('no other site can frame the app, and markup cannot carry its own handlers', async () => {
  const csp = await policy();
  assert.equal(csp['frame-ancestors'], "'none'");
  assert.equal(csp['script-src-attr'], "'none'");
  assert.equal(csp['object-src'], "'none'");
  assert.equal(csp['base-uri'], "'self'");
});
