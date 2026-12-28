'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';
import { db } from '@/lib/data';
import { readPendingSignUp, rememberSignUp } from '@/lib/pending-signup';
import { ButtonSpinner } from '@/components/LoadingIndicator';
import {
  MIN_PASSWORD_LENGTH,
  authRedirectErrorMessage,
  friendlyAuthError,
} from '@/lib/auth-messages';

type Mode = 'signin' | 'signup';
type State = 'idle' | 'loading' | 'error';

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  // The browser holds these two, not React state: they are on the page before
  // its script is, and whatever was typed or autofilled by then has to count.
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  /** The script is up, so a submit is ours to handle and not the browser's. */
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<State>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  /** The email was confirmed on a device that did not sign up. */
  const [confirmed, setConfirmed] = useState(false);
  /** Sent here by an assistant's Connect button, to come back to it after. */
  const [connecting, setConnecting] = useState(false);
  const [loadingAction, setLoadingAction] = useState<'signin' | 'signup' | 'reset' | null>(null);

  const isSignUp = mode === 'signup';

  useEffect(() => {
    setReady(true);
    const params = new URLSearchParams(window.location.search);
    const requestedMode = params.get('mode');
    const requestedError = params.get('error');

    if (requestedMode === 'signup') {
      setMode('signup');
    } else if (requestedMode === 'signin') {
      setMode('signin');
    }

    // Back from "check your email": the address they just signed up with is
    // already in the field, unless the browser or the reader got there first.
    const pending = readPendingSignUp();
    if (pending && requestedMode !== 'signup' && emailRef.current && !emailRef.current.value) {
      emailRef.current.value = pending.email;
      passwordRef.current?.focus();
    }

    setConfirmed(params.get('confirmed') === '1');
    setConnecting((params.get('next') ?? '').startsWith('/api/mcp/authorize'));

    if (requestedError) {
      setErrorMsg(authRedirectErrorMessage(requestedError));
      setState('error');
    }
  }, []);

  function setAuthMode(nextMode: Mode) {
    setMode(nextMode);
    setState('idle');
    setErrorMsg('');

    const url = new URL(window.location.href);
    if (nextMode === 'signup') {
      url.searchParams.set('mode', 'signup');
    } else {
      url.searchParams.delete('mode');
    }
    url.searchParams.delete('error');
    url.searchParams.delete('confirmed');
    window.history.replaceState(null, '', `${url.pathname}${url.search}`);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const email = emailRef.current?.value ?? '';
    const password = passwordRef.current?.value ?? '';
    // Said rather than shown as a grey button, which left people who had
    // filled in two of the three fields with nothing to go on.
    const missing =
      isSignUp && !name.trim()
        ? 'Add your name first.'
        : !email.trim()
          ? 'Add your email first.'
          : !password
            ? 'Add your password first.'
            : isSignUp && password.length < MIN_PASSWORD_LENGTH
              ? `Make the password at least ${MIN_PASSWORD_LENGTH} characters.`
              : '';
    if (missing) {
      setErrorMsg(missing);
      setState('error');
      return;
    }
    setState('loading');
    setLoadingAction(isSignUp ? 'signup' : 'signin');
    setErrorMsg('');

    try {
      const supabase = createClient();

      if (isSignUp) {
        const requestedNext = new URLSearchParams(window.location.search).get('next');
        const safeNext =
          requestedNext &&
          requestedNext.startsWith('/') &&
          !requestedNext.startsWith('//') &&
          !requestedNext.startsWith('/\\')
            ? requestedNext
            : null;
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback${safeNext ? `?next=${encodeURIComponent(safeNext)}` : ''}`,
            data: name.trim() ? { display_name: name.trim() } : undefined,
          },
        });

        if (error) {
          setErrorMsg(friendlyAuthError(error.message, 'signup'));
          setState('error');
          setLoadingAction(null);
        } else if (data.session) {
          // Email confirmations are switched off in Supabase, so sign-up
          // returns a live session. Showing "check your email" here would
          // strand the user on a screen with nothing to wait for.
          await goToNextStep();
        } else {
          rememberSignUp(email.trim(), safeNext);
          router.push('/auth/check-email?kind=signup');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          setErrorMsg(friendlyAuthError(error.message, 'signin'));
          setState('error');
          setLoadingAction(null);
        } else {
          await goToNextStep();
        }
      }
    } catch (error) {
      setErrorMsg(
        friendlyAuthError(error instanceof Error ? error.message : '', mode),
      );
      setState('error');
      setLoadingAction(null);
    }
  }

  async function goToNextStep() {
    let onboarded = false;
    try {
      onboarded = await db.isOnboardingComplete();
    } catch {
      onboarded = false;
    }
    const requestedNext = new URLSearchParams(window.location.search).get('next');
    const safeNext =
      requestedNext &&
      requestedNext.startsWith('/') &&
      !requestedNext.startsWith('//') &&
      !requestedNext.startsWith('/\\')
        ? requestedNext
        : null;
    router.replace(safeNext ?? (onboarded ? '/dashboard' : '/onboarding'));
  }

  async function handleForgotPassword() {
    const target = (emailRef.current?.value ?? '').trim();
    if (!target) {
      setErrorMsg('Enter your email address above first, then tap “Forgot password?”.');
      setState('error');
      return;
    }
    setState('loading');
    setLoadingAction('reset');
    setErrorMsg('');
    try {
      const next = encodeURIComponent('/auth/reset');
      const { error } = await createClient().auth.resetPasswordForEmail(target, {
        redirectTo: `${window.location.origin}/auth/callback?next=${next}`,
      });
      if (error) {
        setErrorMsg(friendlyAuthError(error.message, 'reset'));
        setState('error');
        setLoadingAction(null);
        return;
      }
      router.push('/auth/check-email?kind=reset');
      setLoadingAction(null);
    } catch (error) {
      setErrorMsg(
        friendlyAuthError(error instanceof Error ? error.message : '', 'reset'),
      );
      setState('error');
      setLoadingAction(null);
    }
  }

  function switchMode() {
    setAuthMode(isSignUp ? 'signin' : 'signup');
  }

  return (
    <div className="relative min-h-[100dvh] flex flex-col px-7 animate-fade-in">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-50"
        style={{
          backgroundImage:
            'repeating-linear-gradient(to bottom, transparent 0, transparent 31px, var(--line) 31px, var(--line) 32px)',
          maskImage:
            'linear-gradient(to bottom, transparent, black 20%, black 80%, transparent)',
          WebkitMaskImage:
            'linear-gradient(to bottom, transparent, black 20%, black 80%, transparent)',
        }}
      />

      <div className="relative mx-auto w-full max-w-[360px] flex flex-col flex-1">
        <Link
          href="/"
          className="pt-[max(env(safe-area-inset-top),88px)] mb-9 flex items-center gap-3.5"
        >
          <Mark size={34} />
          <div>
            <p className="m-0 font-serif text-[22px] font-medium tracking-[-0.02em] leading-none">
              Akada
            </p>
            <p className="eyebrow mt-1 mb-0 text-muted">
              Study Planner
            </p>
          </div>
        </Link>

        {/* The mode used to be a segmented control with a solid fill on the
            chosen half, which is how software says "selected" and not how
            this app does. The title says which screen this is, and the line
            at the foot of the page is how you get to the other one. */}
        <div className="mb-8">
          <h1 className="m-0 font-serif text-[34px] font-medium leading-[1.05] tracking-[-0.025em]">
            {isSignUp ? 'Create account' : 'Sign in'}
          </h1>
          {(connecting || isSignUp) && (
          <p className="mt-3 mb-0 max-w-[300px] text-[14px] leading-[1.55] text-muted">
            {connecting
              ? isSignUp
                ? 'Create an Akada account first. After that you come back here to connect Claude.'
                : 'Claude is asking to connect to Akada. Sign in first. New to Akada? Create an account below.'
              : 'Next, you add your courses.'}
          </p>
          )}
        </div>

        {confirmed && !isSignUp && (
          <p role="status" className="m-0 mb-7 text-[15px] leading-[1.55] text-ink">
            Your email is confirmed. Sign in with the password you just chose, here or on
            the device you signed up on.
          </p>
        )}

        {/* No field here has a name, and the button is off until the script is
            up: Enter pressed before then would have the browser send the form
            itself, password in the address and all. */}
        <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-[18px]" aria-busy={state === 'loading'}>
          {isSignUp && (
            <Field label="Name" htmlFor="name">
              <UnderlineInput
                id="name"
                value={name}
                onChange={setName}
                placeholder="Your name"
                autoComplete="name"
                autoFocus
              />
            </Field>
          )}
          <Field label="Email" htmlFor="email">
            <UnderlineInput
              id="email"
              inputRef={emailRef}
              placeholder="you@example.com"
              type="email"
              autoComplete="email"
              autoFocus={!isSignUp}
            />
          </Field>
          <Field label="Password" htmlFor="password">
            <UnderlineInput
              id="password"
              inputRef={passwordRef}
              placeholder="Password"
              type="password"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
            />
            {isSignUp && (
              <p className="mt-2 mb-0 text-[13px] text-muted">
                At least {MIN_PASSWORD_LENGTH} characters.
              </p>
            )}
          </Field>

          <button
            type="submit"
            disabled={!ready || state === 'loading'}
            className={`mt-2.5 w-full min-h-[56px] py-4 rounded-2xl bg-primary text-primary-contrast text-[15px] font-medium tracking-[0.01em] transition-opacity ${state === 'loading' ? 'opacity-30 cursor-not-allowed' : ''}`}
          >
            {state === 'loading'
              ? <span className="flex items-center justify-center gap-2.5"><ButtonSpinner />{loadingAction === 'signup' ? 'Creating your account…' : loadingAction === 'reset' ? 'Sending reset link…' : 'Signing you in…'}</span>
              : isSignUp
                ? 'Create account'
                : 'Sign in'}
          </button>

          {!isSignUp && (
            <button
              type="button"
              className="mt-1 self-center bg-transparent border-0 cursor-pointer text-[13px] text-muted underline underline-offset-4 decoration-line-strong min-h-[44px] px-3"
              onClick={handleForgotPassword}
              disabled={state === 'loading'}
            >
              Forgot password?
            </button>
          )}
        </form>

        {state === 'error' && errorMsg && (
          <p role="alert" className="mt-3 text-center text-[13px] text-priority">
            {errorMsg}
          </p>
        )}

        <div className="mt-auto py-7 text-center">
          <span className="text-[13px] text-muted">
            {isSignUp ? 'Already have an account? ' : 'New here? '}
          </span>
          <button
            type="button"
            onClick={switchMode}
            disabled={state === 'loading'}
            className="bg-transparent border-0 cursor-pointer font-serif text-[14px] text-ink underline underline-offset-4 decoration-line-strong"
          >
            {isSignUp ? 'Sign in' : 'Create account'}
          </button>
        </div>
      </div>
    </div>
  );
}

function Mark({ size = 34 }: { size?: number }) {
  const w = size;
  const h = Math.round(size * (68 / 56));
  return (
    <svg width={w} height={h} viewBox="0 0 56 68" fill="none" aria-hidden>
      <path
        d="M6 4 H50 V60 L28 48 L6 60 Z"
        stroke="currentColor"
        strokeWidth="1.6"
        fill="var(--paper)"
      />
      <text
        x="28"
        y="33"
        textAnchor="middle"
        fontFamily="var(--font-serif), Georgia, serif"
        fontSize="22"
        fontStyle="italic"
        fontWeight="500"
        fill="currentColor"
      >
        A
      </text>
    </svg>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="eyebrow block text-muted mb-2">
        {label}
      </label>
      {children}
    </div>
  );
}

function UnderlineInput({
  id,
  value,
  onChange,
  inputRef,
  placeholder,
  type = 'text',
  autoComplete,
  autoFocus,
}: {
  id: string;
  /** Leave both out, and pass `inputRef`, for a field the browser holds. */
  value?: string;
  onChange?: (v: string) => void;
  inputRef?: React.Ref<HTMLInputElement>;
  placeholder: string;
  type?: string;
  autoComplete?: string;
  autoFocus?: boolean;
}) {
  return (
    <input
      ref={inputRef}
      id={id}
      type={type}
      value={value}
      autoComplete={autoComplete}
      autoFocus={autoFocus}
      onChange={onChange && ((e) => onChange(e.target.value))}
      placeholder={placeholder}
      className="w-full bg-transparent border-0 border-b border-line-strong rounded-none px-0.5 py-2.5 text-[15px] text-ink outline-none focus:border-primary transition-colors placeholder:text-muted"
    />
  );
}
