import type { Metadata } from 'next';
import { pageMeta } from '@/lib/site';

// Private pages: kept out of search results.
export const metadata: Metadata = pageMeta('/notifications', 'Notifications', 'Your Provecho notifications and alert settings.', { noIndex: true });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
