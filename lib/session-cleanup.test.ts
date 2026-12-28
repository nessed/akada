import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { signOutHere } from './session-cleanup';

class FakeStorage {
  private items = new Map<string, string>();
  get length() { return this.items.size; }
  key(i: number) { return [...this.items.keys()][i] ?? null; }
  getItem(k: string) { return this.items.get(k) ?? null; }
  setItem(k: string, v: string) { this.items.set(k, v); }
  removeItem(k: string) { this.items.delete(k); }
}

let cookies: Map<string, string>;
let win: { localStorage: FakeStorage; sessionStorage: FakeStorage };
beforeEach(() => {
  cookies = new Map([['sb-ref-auth-token.0', 'base64-a'], ['sb-ref-auth-token.1', 'b'], ['sb-ref-auth-token-code-verifier', 'v'], ['other', '1']]);
  win = { localStorage: new FakeStorage(), sessionStorage: new FakeStorage() };
  win.localStorage.setItem('lums.activeTimer', '{}');
  win.localStorage.setItem('akada.owner.v1', 'alice');
  win.sessionStorage.setItem('akada.signup', '{"email":"alice@akada.test"}');
  Object.assign(globalThis, {
    window: win,
    document: {
      get cookie() { return [...cookies].map(([k, v]) => `${k}=${v}`).join('; '); },
      set cookie(line: string) {
        const [pair, ...attributes] = line.split(';').map((part) => part.trim());
        if (attributes.includes('Max-Age=0') && attributes.includes('Path=/')) cookies.delete(pair.split('=')[0]);
      },
    },
  });
});

test('signing out leaves nothing of the account behind, even when Supabase cannot be reached', async () => {
  // What supabase-js does offline: hands back an error and keeps the session.
  await signOutHere(async () => ({ error: new Error('Failed to fetch') }));
  assert.deepEqual([...cookies.keys()], ['other']);
  assert.equal(win.localStorage.length, 0);
  assert.equal(win.sessionStorage.length, 0);
});

test('a sign-out that throws or never answers still signs this device out', async (t) => {
  await signOutHere(async () => { throw new Error('not configured'); });
  assert.equal(cookies.has('sb-ref-auth-token.0'), false);

  cookies.set('sb-ref-auth-token', 'x');
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const leaving = signOutHere(() => new Promise(() => {}));
  t.mock.timers.tick(5000);
  await leaving;
  assert.equal(cookies.has('sb-ref-auth-token'), false);
});
