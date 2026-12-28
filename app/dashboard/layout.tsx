import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Today',
  description: 'What to study today.',
  robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
