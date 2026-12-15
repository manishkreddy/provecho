import type { Metadata } from 'next';
import { pageMeta } from '@/lib/site';

export const metadata: Metadata = pageMeta(
  '/find-food',
  'Find surplus food near you',
  'Browse surplus meals, groceries and baked goods from donors across Bengaluru. Verified NGOs and shelters can request food for pickup or delivery.',
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
