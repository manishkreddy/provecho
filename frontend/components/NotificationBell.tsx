'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { useApp } from './AppContext';
import { supabase } from '@/services/supabase';

/** Bell with the unread count. Only shown to signed-in people; checks every few minutes while the tab is open. */
export function NotificationBell() {
  const { t } = useApp();
  const [signedIn, setSignedIn] = useState(false);
  const [unread, setUnread] = useState(0);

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
      setUnread(0);
      return;
    }
    let alive = true;
    const load = () => {
      if (document.visibilityState === 'hidden') return;
      apiRequest<{ unread: number }>('/notifications/unread-count')
        .then((r) => alive && setUnread(r.unread))
        .catch(() => undefined);
    };
    load();
    const timer = setInterval(load, 3 * 60_000);
    const onVisible = () => load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [signedIn]);

  if (!signedIn) return null;
  return (
    <Link
      href="/notifications"
      className="relative inline-flex items-center justify-center w-11 h-11 rounded-full border border-emerald-100 bg-white/70 hover:bg-provecho-light text-provecho-text"
      aria-label={unread > 0 ? t.notifBellUnread(unread) : t.notifBellLabel}
    >
      <Bell className="w-5 h-5" aria-hidden="true" />
      {unread > 0 && (
        <span className="absolute -top-1 -right-1 min-w-[1.25rem] h-5 px-1 rounded-full bg-red-600 text-white text-[0.7rem] font-bold flex items-center justify-center" aria-hidden="true">
          {unread > 9 ? '9+' : unread}
        </span>
      )}
    </Link>
  );
}
