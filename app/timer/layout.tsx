import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Timer',
  description: 'Time a study session.',
  robots: { index: false, follow: false },
};

export default function TimerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
