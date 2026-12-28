'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { inject, pageview } from '@vercel/analytics';
import { nameOnly, screenName } from '@/lib/screen-name';

/* Never in development, in a test or on local data: those are not a student
   opening a screen. */
const ON =
  process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_USE_LOCAL_DATA !== 'true';

/**
 * Counts which screens are opened, with Vercel Web Analytics. The only thing
 * said is the screen's name (`lib/screen-name.ts`), and on a page that has
 * none (sign-in, connecting Claude) the script is not even asked for.
 *
 * The package's own `<Analytics />` reads the address for itself, so this
 * tells it each screen instead. If the owner has not switched Web Analytics
 * on, the script is a 404 and nothing else happens.
 */
export default function ScreenCount() {
  const pathname = usePathname();

  useEffect(() => {
    const screen = screenName(pathname);
    if (!ON || !screen) return;
    const first = !window.va;
    inject({ mode: 'production', disableAutoTrack: true, beforeSend: nameOnly });
    /* The script adds the site a visitor came from to the first view it is
       given. This one is dropped by `nameOnly`, and takes that with it. */
    if (first) pageview({ route: '/auth', path: '/auth' });
    pageview({ route: screen, path: screen });
  }, [pathname]);

  return null;
}
