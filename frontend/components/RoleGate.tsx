'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { FormAlert } from './FormAlert';
import { apiRequest } from '@/services/api';
import { supabase } from '@/services/supabase';
import { useApp } from './AppContext';
import { tr } from '@/services/i18n-labels';

type Role = 'donor' | 'receiver' | 'volunteer' | 'admin';

const ONLY_FOR: Record<string, string> = {
  donor: 'This page is only for food donors.',
  receiver: 'This page is only for receiving organisations.',
  volunteer: 'This page is only for volunteers.',
};

/**
 * Shows a dashboard only to signed-in users with one of the given roles.
 * Signed-out visitors go to sign in (and come back here after); other roles
 * get a short note with a link to their own dashboard. The API checks roles
 * too, so this only keeps people from seeing a page that isn't theirs.
 */
export function RoleGate({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { lang } = useApp();
  const T = (s: string) => tr(lang, s);
  const router = useRouter();
  const [state, setState] = useState<'checking' | 'allowed' | 'other_role'>('checking');
  const [myRole, setMyRole] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const toLogin = () => {
      const here = window.location.pathname + window.location.search;
      router.replace(`/login?next=${encodeURIComponent(here)}`);
    };
    (async () => {
      const session = supabase ? (await supabase.auth.getSession()).data.session : null;
      if (!session) return toLogin();
      const me = await apiRequest<any>('/auth/me').catch(() => null);
      if (!alive) return;
      const role = me?.user?.role ?? me?.role ?? null;
      if (!role) return toLogin();
      setMyRole(role);
      setState(roles.includes(role) ? 'allowed' : 'other_role');
    })();
    return () => {
      alive = false;
    };
    // roles is a constant list per page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  if (state === 'allowed') return <>{children}</>;

  const ownDashboard =
    myRole && ['donor', 'receiver', 'volunteer', 'admin'].includes(myRole) ? `/dashboard/${myRole}` : '/dashboard/account';

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-16">
        {state === 'checking' ? (
          <p role="status" className="text-provecho-muted">{T('Checking your sign-in…')}</p>
        ) : (
          <FormAlert tone="info" title={T('Not your dashboard')}>
            {T(ONLY_FOR[roles[0]] ?? 'This page is not available for your account.')}{' '}
            <Link href={ownDashboard} className="underline font-semibold">{T('Go to my dashboard')}</Link>
          </FormAlert>
        )}
      </main>
      <Footer />
    </div>
  );
}
