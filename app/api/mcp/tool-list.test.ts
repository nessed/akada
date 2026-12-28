import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';
import { createServer } from './route';
import { READ_SCOPE, WRITE_SCOPE } from './scopes';

/*
 * The tool list is sent with every conversation, so its size is a cost every
 * student pays on every message, and its words are what Claude acts on.
 */

type Tool = { title?: string; description?: string; inputSchema?: z.ZodObject };

const server = createServer({
  v: 1,
  kind: 'access',
  iat: 0,
  exp: 0,
  clientId: 'test',
  scope: `${READ_SCOPE} ${WRITE_SCOPE}`,
  userId: 'user-1',
  supabaseAccessToken: 'unused',
});
const tools = Object.entries((server as unknown as { _registeredTools: Record<string, Tool> })._registeredTools);

const REAL = '3f0c1a52-8a4e-4c1b-9d57-0e6f2b7a9c11';

/** Every field that takes an id, however deep, as [path, schema]. */
function idFields(schema: z.ZodType, path: string): [string, z.ZodType][] {
  let inner = schema as z.ZodType & { unwrap?: () => z.ZodType; element?: z.ZodType; shape?: Record<string, z.ZodType> };
  while (typeof inner.unwrap === 'function' && !inner.element) inner = inner.unwrap() as typeof inner;
  if (inner.element) return idFields(inner.element, path);
  if (inner.shape) return Object.entries(inner.shape).flatMap(([key, value]) => idFields(value, `${path}.${key}`));
  return /[._]ids?$/.test(path) ? [[path, inner]] : [];
}

test('an id is a plain string in the list, and still checked when it arrives', () => {
  const fields = tools.flatMap(([name, tool]) => (tool.inputSchema ? idFields(tool.inputSchema, name) : []));
  assert.ok(fields.length >= 45, `only ${fields.length} id fields found`);
  for (const [path, schema] of fields) {
    assert.ok(schema.safeParse(REAL).success, path);
    const bad = schema.safeParse('econ-100');
    assert.ok(!bad.success, `${path} takes anything`);
    assert.match(bad.error.issues[0].message, /not an Akada id/, path);
  }
  const printed = JSON.stringify(tools.map(([, tool]) => tool.inputSchema && z.toJSONSchema(tool.inputSchema, { io: 'input' })));
  assert.doesNotMatch(printed, /"format":"uuid"|0-9a-fA-F/);
});
