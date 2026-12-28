'use client';

import useSWR from 'swr';
import { createClient } from './supabase';

/**
 * Whether this account has ever allowed Claude in. The consent route writes
 * the moment onto the account (app/api/mcp/authorize), so a reader who has
 * connected is not told to connect again under every prompt.
 *
 * It says "has connected", not "is connected": removing Akada in Claude
 * tells Akada nothing, so whatever reads this keeps a way back to the steps.
 * `null` until it is known, and for good where there is no account to ask.
 */
export function useClaudeConnected(enabled = true): boolean | null {
  const { data } = useSWR(enabled ? 'claude-connected' : null, async () => {
    try {
      // getUser rather than the session: the browser's own token was issued
      // before the connection was made and does not carry it.
      const { data: auth } = await createClient().auth.getUser();
      return auth.user ? typeof auth.user.user_metadata?.claude_connected_at === 'string' : null;
    } catch {
      return null;
    }
  });
  return data ?? null;
}
