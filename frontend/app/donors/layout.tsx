import type { Metadata } from 'next';
import { pageMeta } from '@/lib/site';

export const metadata: Metadata = pageMeta(
  '/donors',
  'Food donors in Bengaluru',
  'Meet the restaurants, caterers, stores and households sharing surplus food on Provecho, with their verified status, ratings and meals donated.',
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
