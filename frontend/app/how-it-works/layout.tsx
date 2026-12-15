import type { Metadata } from 'next';
import { pageMeta } from '@/lib/site';

export const metadata: Metadata = pageMeta(
  '/how-it-works',
  'How Provecho works',
  'See how donors, verified receivers and volunteers move surplus food from a full kitchen to a full plate, with food safety checks at every step.',
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
