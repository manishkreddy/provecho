import type { Metadata } from 'next';
import { pageMeta } from '@/lib/site';

export const metadata: Metadata = pageMeta(
  '/login',
  'Sign in',
  'Sign in or create a Provecho account with a one-time code sent to your email. No password needed.',
);

export { default } from '../auth/login/page';
