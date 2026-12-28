import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';

process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:1';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= 'test';

/** The sign-in page as the browser has it before the page's script runs. */
async function servedForm(): Promise<string> {
  const { default: AuthPage } = await import('./page');
  const router = {} as React.ContextType<typeof AppRouterContext>;
  const html = renderToStaticMarkup(
    createElement(AppRouterContext.Provider, { value: router }, createElement(AuthPage)),
  );
  return html.slice(html.indexOf('<form'), html.indexOf('</form>'));
}

test('the sign-in form cannot put a password in the address before its script runs', async () => {
  const form = await servedForm();
  assert.match(form, /<form[^>]*method="post"/);
  assert.match(form, /type="password"/);
  // A field with no name is never sent.
  assert.doesNotMatch(form, /<input[^>]*\sname=/);
  // Enter in a field does nothing while the form's first submit button is off.
  assert.match(form, /<button type="submit" disabled=""/);
});

test('the served fields carry no value, so hydration leaves what was typed alone', async () => {
  const form = await servedForm();
  assert.doesNotMatch(form, /<input[^>]*\svalue=/);
});
