import { NextRequest } from 'next/server';
import { matchKnownCallback, oauthError } from '../_shared';
import { registerMcpClient } from '@/lib/mcp-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Claude registers one callback and ChatGPT two. The whole list is sealed into
// client_id and sent back, so an open-ended one made a small request answer
// with megabytes.
const MAX_REDIRECT_URIS = 10;

export async function POST(request: NextRequest) {
  let body: { redirect_uris?: unknown; client_name?: unknown };
  try {
    body = await request.json();
  } catch {
    return oauthError('invalid_client_metadata', 'Client registration needs a JSON body.');
  }

  const redirectUris = Array.isArray(body.redirect_uris)
    ? body.redirect_uris.filter((uri): uri is string => typeof uri === 'string')
    : [];
  if (redirectUris.length > MAX_REDIRECT_URIS) {
    return oauthError('invalid_redirect_uri', `Register at most ${MAX_REDIRECT_URIS} callback URLs.`);
  }
  const names = redirectUris.map(matchKnownCallback);
  const clientName = redirectUris.length > 0 && names.every((name) => name && name === names[0]) ? names[0] : null;
  if (!clientName) {
    return oauthError(
      'invalid_redirect_uri',
      `This connector only accepts a registered callback URL from Claude, ChatGPT, or Gemini. Got: ${JSON.stringify(redirectUris)}`,
    );
  }

  const clientId = registerMcpClient(redirectUris, clientName);
  return Response.json(
    {
      client_id: clientId,
      client_name: clientName,
      redirect_uris: redirectUris,
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
    },
    { status: 201, headers: { 'Cache-Control': 'no-store' } },
  );
}
