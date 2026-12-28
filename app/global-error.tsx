'use client';

import { useEffect } from 'react';
import { reportClientError } from '@/lib/report-error';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Global application error:', error);
    reportClientError(error, 'global');
  }, [error]);

  return (
    <html lang="en">
      <body>
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: '#F8F5EF',
            color: '#1A1714',
            fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
          }}
        >
          <div style={{ maxWidth: 360, textAlign: 'center' }}>
            <h1 style={{ margin: 0, fontSize: 30, fontWeight: 600 }}>
              Something went wrong
            </h1>
            <p style={{ margin: '12px 0 0', fontSize: 14, lineHeight: 1.6 }}>
              If your timer was running, it should still be there.
            </p>
            <button
              type="button"
              onClick={reset}
              style={{
                marginTop: 28,
                height: 48,
                border: 0,
                borderRadius: 16,
                padding: '0 24px',
                background: '#1A1714',
                color: '#F8F5EF',
                fontWeight: 500,
              }}
            >
              Try again
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
