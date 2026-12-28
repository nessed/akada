import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { RETIRED_TOOLS } from './retired-tools';
import { createServer } from './route';
import { READ_SCOPE, WRITE_SCOPE } from './scopes';

type Reply = { id?: number; result?: Record<string, any>; error?: { message: string } };

async function connect(scope: string) {
  const server = createServer({ v: 1, kind: 'access', iat: 0, exp: 0, clientId: 'test', scope, userId: 'user-1', supabaseAccessToken: 'unused' });
  const [client, serverSide] = InMemoryTransport.createLinkedPair();
  const pending = new Map<number, (reply: Reply) => void>();
  client.onmessage = (message) => {
    const reply = message as Reply;
    if (typeof reply.id === 'number') pending.get(reply.id)?.(reply);
  };
  await server.connect(serverSide);
  await client.start();
  let next = 0;
  const call = (method: string, params: unknown = {}) =>
    new Promise<Reply>((resolve) => {
      const id = ++next;
      pending.set(id, resolve);
      void client.send({ jsonrpc: '2.0', id, method, params } as never);
    });
  await call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  await client.send({ jsonrpc: '2.0', method: 'notifications/initialized' } as never);
  return call;
}

for (const [grant, scope] of [['full', `${READ_SCOPE} ${WRITE_SCOPE}`], ['read-only', READ_SCOPE]]) {
  test(`a tool that is gone is not listed, and says what to use now, on a ${grant} grant`, async () => {
    const call = await connect(scope);
    const listed = new Set(((await call('tools/list')).result?.tools as { name: string }[]).map((tool) => tool.name));
    assert.equal(Object.keys(RETIRED_TOOLS).length, 19);
    for (const name of Object.keys(RETIRED_TOOLS)) {
      assert.ok(!listed.has(name), name);
      const reply = await call('tools/call', { name, arguments: { task_ids: ['x'] } });
      assert.equal(reply.result?.isError, true, name);
      const said = String(reply.result?.content[0].text);
      assert.ok(said.startsWith(`${name} is no longer an Akada tool, and nothing was done. `), said);
      assert.ok(said.length < 200, said);
    }
    // A name that never was still gets the ordinary answer.
    assert.match(String((await call('tools/call', { name: 'nope', arguments: {} })).error?.message), /not found/);
  });
}

test('every tool a retired one points to exists', async () => {
  const call = await connect(`${READ_SCOPE} ${WRITE_SCOPE}`);
  const listed = new Set(((await call('tools/list')).result?.tools as { name: string }[]).map((tool) => tool.name));
  for (const [name, now] of Object.entries(RETIRED_TOOLS)) {
    const named = (now.match(/\b[a-z]+(?:_[a-z]+)+\b/g) ?? []).filter((word) => !['current_session', 'study_session', 'weak_point', 'target_percent'].includes(word));
    assert.ok(named.length > 0, name);
    for (const word of named) assert.ok(listed.has(word), `${name} points to ${word}`);
  }
});
