import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Record',
  description: 'Your weeks of study, course pages and stamps.',
  robots: { index: false, follow: false },
};

export default function RecordLayout({ children }: { children: React.ReactNode }) {
  return children;
}
