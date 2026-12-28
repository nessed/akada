import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkResource,
  hasAllowedScopes,
  htmlEscape,
  mcpSupabase,
  mcpUrl,
  oauthError,
} from '../_shared';
import { issueAuthorizationCode, readMcpClient } from '@/lib/mcp-auth';
import { WRITE_SCOPE } from '../scopes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type AuthorizationParams = {
  clientId: string;
  clientName: string;
  redirectUri: string;
  codeChallenge: string;
  scope: string;
  resource: string;
  state: string | null;
};

function parseAuthorizationParams(searchParams: URLSearchParams): AuthorizationParams | Response {
  const clientId = searchParams.get('client_id');
  const redirectUri = searchParams.get('redirect_uri');
  const codeChallenge = searchParams.get('code_challenge');
  const scope = hasAllowedScopes(searchParams.get('scope'));
  if (searchParams.get('response_type') !== 'code') {
    return oauthError('unsupported_response_type', 'Only the authorization-code flow is supported.');
  }
  if (!clientId || !redirectUri || !codeChallenge || !scope) {
    return oauthError('invalid_request', 'client_id, redirect_uri, code_challenge and valid scopes are required.');
  }
  if (searchParams.get('code_challenge_method') !== 'S256') {
    return oauthError('invalid_request', 'PKCE with S256 is required.');
  }
  if (!checkResource(searchParams.get('resource'))) {
    return oauthError('invalid_target', `This authorization server only issues tokens for ${mcpUrl()}.`);
  }
  let clientName: string;
  try {
    const client = readMcpClient(clientId);
    if (!client.redirectUris.includes(redirectUri)) {
      return oauthError('invalid_request', 'The redirect URI does not match the registered client.');
    }
    clientName = client.clientName;
  } catch {
    return oauthError('invalid_client', 'The connector registration has expired or is invalid.');
  }
  return { clientId, clientName, redirectUri, codeChallenge, scope, resource: mcpUrl(), state: searchParams.get('state') };
}

function createSessionClient(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error('Supabase is not configured.');
  const pendingCookies: { name: string; value: string; options: Record<string, unknown> }[] = [];
  const client = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies) => {
        cookies.forEach(({ name, value }) => request.cookies.set(name, value));
        pendingCookies.push(...cookies.map(({ name, value, options }) => ({
          name,
          value,
          options: (options ?? {}) as Record<string, unknown>,
        })));
      },
    },
  });
  return { client, pendingCookies };
}

function withCookies(response: NextResponse, pendingCookies: { name: string; value: string; options: Record<string, unknown> }[]) {
  for (const cookie of pendingCookies) response.cookies.set(cookie.name, cookie.value, cookie.options);
  return response;
}

async function currentSession(request: NextRequest) {
  const sessionClient = createSessionClient(request);
  const {
    data: { user },
  } = await sessionClient.client.auth.getUser();
  const {
    data: { session },
  } = await sessionClient.client.auth.getSession();
  return { ...sessionClient, user, session };
}

function isLoopback(host: string) {
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

// The consent copy has to match what the token can actually do: a reviewer
// reads this screen against the tool list, and a user decides on it.
function accessSummary(params: AuthorizationParams) {
  const name = htmlEscape(params.clientName);
  const canWrite = params.scope.split(/\s+/).includes(WRITE_SCOPE);
  return canWrite
    ? `${name} will be able to read your Akada courses, tasks, study sessions, notes, quizzes, recall and grades, and add, change and permanently delete them. In ${name}’s connector settings you can make any change wait for your approval first.`
    : `${name} will be able to read your Akada courses, tasks, study sessions, notes, quizzes, recall and grades. It will not be able to change or delete anything.`;
}

// The MCP authorization spec asks the consent screen to show where the code
// is going, and to warn when that is a program on this computer, since any
// local process can listen on a loopback port.
function destinationNote(params: AuthorizationParams) {
  const { host, hostname } = new URL(params.redirectUri);
  if (isLoopback(hostname)) {
    return `After you allow it, Akada sends you back to <strong>${htmlEscape(host)}</strong>, a program running on this computer. Only continue if you just started connecting from ${htmlEscape(params.clientName)} on this machine.`;
  }
  return `After you allow it, Akada sends you back to <strong>${htmlEscape(host)}</strong>.`;
}

/** Back to the assistant with a plain no, the way OAuth says one. */
function declined(params: AuthorizationParams) {
  const back = new URL(params.redirectUri);
  back.searchParams.set('error', 'access_denied');
  if (params.state) back.searchParams.set('state', params.state);
  return back.toString();
}

function consentPage(params: AuthorizationParams, email: string) {
  const hidden = (name: string, value: string) => `<input type="hidden" name="${name}" value="${htmlEscape(value)}" />`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Connect ${htmlEscape(params.clientName)} to Akada</title>
<style>*{box-sizing:border-box}body{margin:0;background:#f8f5ed;color:#1e1b17;font:16px Georgia,serif}.wrap{width:min(92vw,460px);margin:min(9vh,72px) auto;padding:clamp(22px,6vw,32px);border:1px solid #ddd4c1;border-radius:18px;background:#fffdf8}.note{color:#756b5c;line-height:1.55}.dest{margin:14px 0 0;font:13px/1.5 system-ui,sans-serif;color:#5b5245}.dest strong{color:#1e1b17}label{display:block;margin-top:24px;font:600 13px system-ui,sans-serif;color:#332e27}input{width:100%;box-sizing:border-box;margin-top:8px;padding:12px 14px;border:1px solid #d8cfbd;border-radius:11px;background:#fff;font:16px Georgia,serif;color:#1e1b17}.hint{margin:10px 0 0;font:13px/1.5 system-ui,sans-serif;color:#8b806d}.error{margin:16px 0 0;font:600 13px system-ui,sans-serif;color:#9b3d2e}.brand{display:flex;align-items:center;gap:12px;margin:0 0 22px;font:500 21px Georgia,serif}h1{margin:0;font:500 28px/1.15 Georgia,serif;letter-spacing:-.02em}.who{margin:18px 0 0;padding:12px 14px;border-radius:11px;background:#f3eee1;font:14px/1.45 system-ui,sans-serif;overflow-wrap:anywhere}.hint a{border:0;padding:0;font:inherit;color:#332e27;text-decoration:underline;text-underline-offset:3px}.actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:26px}button,a{border-radius:11px;padding:12px 16px;font:600 14px system-ui,sans-serif;text-decoration:none;cursor:pointer}button{border:0;background:#1e1b17;color:#fff}a{border:1px solid #d8cfbd;color:#332e27}</style></head>
<body><main class="wrap"><p class="brand"><svg width="26" height="32" viewBox="0 0 56 68" fill="none" aria-hidden="true"><path d="M6 4H50V60L28 48L6 60Z" stroke="currentColor" stroke-width="1.6" fill="#fffdf8"/><text x="28" y="33" text-anchor="middle" font-family="Georgia,serif" font-size="22" font-style="italic" fill="currentColor">A</text></svg>Akada</p><h1>Connect ${htmlEscape(params.clientName)} to Akada?</h1><p class="who">Signed in to Akada as <strong>${htmlEscape(email)}</strong></p><p class="note">${accessSummary(params)}</p><p class="dest">${destinationNote(params)}</p><form id="mcp-consent" method="post" action="/api/mcp/authorize">${hidden('response_type', 'code')}${hidden('client_id', params.clientId)}${hidden('redirect_uri', params.redirectUri)}${hidden('code_challenge', params.codeChallenge)}${hidden('code_challenge_method', 'S256')}${hidden('scope', params.scope)}${hidden('resource', params.resource)}${params.state ? hidden('state', params.state) : ''}<label for="password">Your Akada password</label><input id="password" name="password" type="password" autocomplete="current-password" required autofocus /><p class="hint">The one you use for Akada, not for ${htmlEscape(params.clientName)}. It is checked here and ${htmlEscape(params.clientName)} never sees it. <a href="/auth/reset" target="_blank" rel="noreferrer">Forgot it? Set a new one</a>, then come back to this page.</p><p class="error" id="error" hidden></p><div class="actions"><button type="submit">Allow connection</button><a href="${htmlEscape(declined(params))}">Cancel</a></div></form></main><script>document.getElementById('mcp-consent').addEventListener('submit',async(event)=>{event.preventDefault();const form=event.currentTarget;const box=document.getElementById('error');box.hidden=true;const response=await fetch(form.action,{method:'POST',body:new FormData(form),headers:{Accept:'application/json'}});if(!response.ok){const failure=await response.json().catch(()=>null);box.textContent=(failure&&failure.error_description)||'Akada could not connect. Please try again.';box.hidden=false;return}const payload=await response.json();window.location.assign(payload.redirect_uri)})</script></body></html>`;
}

export async function GET(request: NextRequest) {
  const parsed = parseAuthorizationParams(request.nextUrl.searchParams);
  if (parsed instanceof Response) return parsed;
  const auth = await currentSession(request);
  if (!auth.user || !auth.session) {
    const next = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    return withCookies(NextResponse.redirect(new URL(`/auth?next=${encodeURIComponent(next)}`, request.nextUrl.origin)), auth.pendingCookies);
  }
  return withCookies(new NextResponse(consentPage(parsed, auth.user.email ?? 'your account'), {
    headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/html; charset=utf-8' },
  }), auth.pendingCookies);
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (origin !== request.nextUrl.origin) return oauthError('invalid_request', 'Invalid authorization request origin.', 403);
  const form = await request.formData();
  const params = parseAuthorizationParams(new URLSearchParams(
    [...form.entries()].flatMap(([key, value]) => typeof value === 'string' ? [[key, value]] : []),
  ));
  if (params instanceof Response) return params;
  const auth = await currentSession(request);
  if (!auth.user || !auth.session) {
    return oauthError('login_required', 'Sign in to Akada before connecting Claude.', 401);
  }

  // The connector gets a Supabase session of its own rather than a copy of this
  // browser's. Supabase rotates a refresh token every time it is used, so two
  // holders of one session invalidate each other: the browser would refresh
  // within the hour and the connector would be dead the first time Claude tried
  // to renew. Signing in again here starts a separate session that only Claude
  // ever refreshes.
  const password = form.get('password');
  if (typeof password !== 'string' || !password) {
    return oauthError('invalid_request', 'Enter your Akada password to connect Claude.');
  }
  if (!auth.user.email) {
    return oauthError('invalid_request', 'Your Akada account has no email address to confirm.');
  }
  const connector = await mcpSupabase().auth.signInWithPassword({ email: auth.user.email, password });
  if (connector.error || !connector.data.session || connector.data.user?.id !== auth.user.id) {
    return oauthError('access_denied', 'That password does not match your Akada account.', 401);
  }

  // So the app can stop telling this reader to connect
  // (lib/use-claude-connected.ts). Never worth failing a connection over.
  if (params.clientName === 'Claude') {
    await auth.client.auth
      .updateUser({ data: { claude_connected_at: new Date().toISOString() } })
      .catch(() => null);
  }

  const code = issueAuthorizationCode({
    clientId: params.clientId,
    redirectUri: params.redirectUri,
    codeChallenge: params.codeChallenge,
    scope: params.scope,
    resource: params.resource,
    userId: auth.user.id,
    supabaseAccessToken: connector.data.session.access_token,
    supabaseRefreshToken: connector.data.session.refresh_token,
    supabaseExpiresAt: connector.data.session.expires_at,
  });
  const redirect = new URL(params.redirectUri);
  redirect.searchParams.set('code', code);
  if (params.state) redirect.searchParams.set('state', params.state);
  if (request.headers.get('accept')?.includes('application/json')) {
    return Response.json({ redirect_uri: redirect.toString() }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  return withCookies(NextResponse.redirect(redirect), auth.pendingCookies);
}
