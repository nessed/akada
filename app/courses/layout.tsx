import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Courses',
  description: 'Your courses this semester and their weekly goals.',
  robots: { index: false, follow: false },
};

export default function CoursesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
