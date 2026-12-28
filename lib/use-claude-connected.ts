'use client';

import useSWR from 'swr';
import { createClient } from './supabase';

/**
 * When this account last allowed Claude in, as an ISO date and time. The consent route writes
 * the moment onto the account (app/api/mcp/authorize), so a reader who has
 * connected is not told to connect again under every prompt.
 *
 * It says "has connected", not "is connected": removing Akada in Claude
 * tells Akada nothing, so whatever reads this keeps a way back to the steps.
 * `undefined` while it is being asked, and `null` when it never has, or
 * there is no account to ask. Asked again whenever the reader comes back to the tab, which is how
 * the connect sheet moves on by itself. A phone does not always say that it
 * has come back, so while the reader is `waiting` on Claude it is also asked
 * every few seconds the page is in view.
 */
export function useClaudeConnected(enabled = true, waiting = false): string | null | undefined {
  const { data, isLoading } = useSWR(enabled ? 'claude-connected' : null, async () => {
    try {
      // getUser rather than the session: the browser's own token was issued
      // before the connection was made and does not carry it.
      const { data: auth } = await createClient().auth.getUser();
      const at = auth.user?.user_metadata?.claude_connected_at;
      return typeof at === 'string' ? at : null;
    } catch {
      return null;
    }
  }, { refreshInterval: waiting ? 5000 : 0 });
  return data === undefined && isLoading ? undefined : data ?? null;
}
