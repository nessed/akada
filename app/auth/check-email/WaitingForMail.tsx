'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase';
import { friendlyAuthError } from '@/lib/auth-messages';
import { readPendingSignUp, type PendingSignUp } from '@/lib/pending-signup';

/**
 * What to do while the confirmation mail is on its way. The three ways this
 * page used to strand someone: a typo in an address it never showed, a mail
 * that did not come and could not be sent again, and a link opened on a phone
 * while the laptop went on saying "check your email".
 */
export default function WaitingForMail() {
  const [pending, setPending] = useState<PendingSignUp | null>(null);
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [problem, setProblem] = useState('');

  useEffect(() => setPending(readPendingSignUp()), []);

  async function resend() {
    if (!pending) return;
    setState('sending');
    setProblem('');
    try {
      const next = pending.next ? `?next=${encodeURIComponent(pending.next)}` : '';
      const { error } = await createClient().auth.resend({
        type: 'signup',
        email: pending.email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback${next}` },
      });
      if (error) throw error;
      setState('sent');
    } catch (error) {
      setProblem(friendlyAuthError(error instanceof Error ? error.message : '', 'resend'));
      setState('idle');
    }
  }

  const signIn = pending?.next ? `/auth?next=${encodeURIComponent(pending.next)}` : '/auth';

  return (
    <>
      <p className="mx-auto mt-3 mb-0 max-w-[340px] text-[15px] leading-[1.6] text-ink-soft">
        We sent a link to{' '}
        {pending ? <strong className="font-medium text-ink break-all">{pending.email}</strong> : 'the address you signed up with'}.
        Open it to finish setting up Akada.
      </p>
      <p className="mx-auto mt-5 mb-0 max-w-[320px] font-serif text-[14px] italic leading-[1.6] text-muted">
        The subject is &ldquo;Confirm your signup&rdquo;, and it may say it is from Supabase, the
        service that handles Akada&apos;s sign-in. Look in spam if it is not there in a minute.
      </p>

      {/* A plain load, not a Link: the router hands back the sign-up page it
          already holds for this path, and the button led to Create account. */}
      <a
        href={signIn}
        className="mt-8 inline-flex min-h-[48px] items-center rounded-2xl border border-line-strong px-6 text-[14px] font-medium text-ink transition-colors hover:bg-bg-tint"
      >
        I&apos;ve opened it, sign me in
      </a>
      {pending && (
        <button
          type="button"
          onClick={resend}
          disabled={state !== 'idle'}
          className="mt-3 min-h-[44px] bg-transparent px-3 font-serif text-[14px] italic text-muted underline decoration-line-strong underline-offset-4 disabled:no-underline"
        >
          {state === 'sending' ? 'Sending…' : state === 'sent' ? 'Sent again' : 'Send it again'}
        </button>
      )}
      {state === 'sent' && (
        <p role="status" className="mx-auto mt-1 mb-0 max-w-[320px] font-serif text-[13px] italic leading-[1.55] text-muted">
          Still nothing? You may already have an account with this address. Try signing in, or
          use Forgot password there.
        </p>
      )}
      {problem && (
        <p role="alert" className="mx-auto mt-1 mb-0 max-w-[320px] font-serif text-[13px] italic text-priority">
          {problem}
        </p>
      )}
      <Link
        href="/auth?mode=signup"
        className="mt-2 py-2 font-serif text-[13px] italic text-muted transition-colors hover:text-ink"
      >
        Wrong address? Start again
      </Link>
    </>
  );
}
