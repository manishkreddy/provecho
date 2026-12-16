'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LayoutDashboard, LogOut } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { supabase } from '@/services/supabase';
import { useApp } from './AppContext';
import { tr } from '@/services/i18n-labels';

/** "Sign in" for visitors; "My dashboard" and "Sign out" once someone is signed in. */
/** `compact`: on laptop widths (below 1536px) "My dashboard" shows as an icon so the header fits. */
export function AccountMenu({
  className = '',
  block = false,
  compact = false,
}: {
  className?: string;
  block?: boolean;
  compact?: boolean;
}) {
  const { t, lang } = useApp();
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => alive && setSignedIn(Boolean(data.session)));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setSignedIn(Boolean(session)));
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!signedIn) {
      setRole(null);
      return;
    }
    let alive = true;
    apiRequest<any>('/auth/me')
      .then((me) => alive && setRole(me?.user?.role ?? me?.role ?? null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [signedIn]);

  if (!signedIn) {
    return (
      <Link href="/login" className={`btn-primary !py-2.5 !px-5 whitespace-nowrap shrink-0 ${className}`}>
        {t.navSignIn}
      </Link>
    );
  }

  const home = role && ['donor', 'receiver', 'volunteer', 'admin'].includes(role) ? `/dashboard/${role}` : '/dashboard/account';
  return (
    <div className={`flex items-center gap-2 ${block ? 'w-full' : ''} ${className}`}>
      <Link
        href={home}
        className={`btn-primary !py-2.5 !px-4 whitespace-nowrap ${block ? 'flex-1' : ''}`}
        aria-label={compact ? tr(lang, 'My dashboard') : undefined}
        title={compact ? tr(lang, 'My dashboard') : undefined}
      >
        {compact && <LayoutDashboard className="w-4 h-4 2xl:hidden" aria-hidden="true" />}
        <span className={compact ? 'hidden 2xl:inline' : undefined}>{tr(lang, 'My dashboard')}</span>
      </Link>
      <button
        type="button"
        className="btn-secondary !py-2.5 !px-3 whitespace-nowrap"
        aria-label={tr(lang, 'Sign out')}
        title={tr(lang, 'Sign out')}
        onClick={async () => {
          await supabase?.auth.signOut().catch(() => undefined);
          router.push('/');
        }}
      >
        <LogOut className="w-4 h-4" aria-hidden="true" />
        {block && <span>{tr(lang, 'Sign out')}</span>}
      </button>
    </div>
  );
}
