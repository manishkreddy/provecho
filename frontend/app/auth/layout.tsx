import type { Metadata } from 'next';
import { pageMeta } from '@/lib/site';

// Private pages: kept out of search results.
export const metadata: Metadata = pageMeta('/login', 'Sign in', 'Sign in to Provecho with a one-time code sent to your email.', { noIndex: true });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
