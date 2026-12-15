import type { Metadata } from 'next';
import { pageMeta } from '@/lib/site';

export const metadata: Metadata = pageMeta(
  '/donate',
  'Donate surplus food',
  'List extra food from your kitchen, restaurant, event or store in a few steps, and Provecho connects it with verified shelters and NGOs nearby.',
);

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
