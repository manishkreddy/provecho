import type { Metadata } from 'next';
import { pageMeta } from '@/lib/site';

// Private pages: kept out of search results.
export const metadata: Metadata = pageMeta('/dashboard', 'Your dashboard', 'Your Provecho dashboard.', { noIndex: true });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
