'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, Mail, ShieldAlert } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FormAlert } from '@/components/FormAlert';
import { PushToggle } from '@/components/PushToggle';
import { apiRequest } from '@/services/api';
import { useApp } from '@/components/AppContext';
import { AppNotification, NotificationPrefs, TONE_CLASS, timeAgo, toneFor } from '@/lib/notifications';

const SWITCH_KEYS: { key: keyof NotificationPrefs; label: 'prefClaimLabel' | 'prefReminderLabel' | 'prefNearbyLabel' | 'prefEmailLabel'; hint: 'prefClaimHint' | 'prefReminderHint' | 'prefNearbyHint' | 'prefEmailHint' }[] = [
  { key: 'claim_updates', label: 'prefClaimLabel', hint: 'prefClaimHint' },
  { key: 'pickup_reminders', label: 'prefReminderLabel', hint: 'prefReminderHint' },
  { key: 'nearby_food_alerts', label: 'prefNearbyLabel', hint: 'prefNearbyHint' },
  { key: 'email_enabled', label: 'prefEmailLabel', hint: 'prefEmailHint' },
];

const PREF_FIELD: Record<string, string> = {
  claim_updates: 'claimUpdates',
  pickup_reminders: 'pickupReminders',
  nearby_food_alerts: 'nearbyFoodAlerts',
  email_enabled: 'emailEnabled',
};

export default function NotificationsPage() {
  const { t } = useApp();
  const SWITCHES = SWITCH_KEYS.map((s) => ({ key: s.key, label: t[s.label], hint: t[s.hint] }));
  const [items, setItems] = useState<AppNotification[]>([]);
  const [prefs, setPrefs] = useState<(NotificationPrefs & { role?: string }) | null>(null);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [notice, setNotice] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const [list, p] = await Promise.all([apiRequest<AppNotification[]>('/notifications'), apiRequest<NotificationPrefs>('/notifications/preferences')]);
      setItems(list);
      setPrefs(p);
      setNotice(null);
    } catch {
      setNotice(t.notifSignIn);
    } finally {
      setLoaded(true);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'PATCH' });
    load();
  };

  const open = async (n: AppNotification) => {
    if (!n.is_read) {
      setItems((cur) => cur.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      apiRequest(`/notifications/${n.id}/read`, { method: 'PATCH' }).catch(() => undefined);
    }
  };

  const toggle = async (key: keyof NotificationPrefs, value: boolean) => {
    if (!prefs) return;
    const body = { [PREF_FIELD[key as string]]: value };
    const before = prefs;
    setPrefs({ ...prefs, [key]: value });
    try {
      await apiRequest('/notifications/preferences', { method: 'PATCH', body: JSON.stringify(body) });
      setMsg({ tone: 'success', text: t.prefSaved });
    } catch (err: any) {
      setPrefs(before);
      setMsg({ tone: 'error', text: err?.message || t.prefSaveFailed });
    }
  };

  const shown = filter === 'unread' ? items.filter((n) => !n.is_read) : items;
  const unread = items.filter((n) => !n.is_read).length;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-3xl w-full mx-auto px-4 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold flex items-center gap-2.5">
            <Bell className="w-7 h-7 text-provecho-primary" aria-hidden="true" />
            <span>{t.notifTitle}</span>
          </h1>
          <button
            type="button"
            onClick={markAllRead}
            disabled={unread === 0}
            className="touch-target px-4 py-2 rounded-xl border border-emerald-200 text-sm font-semibold flex items-center gap-1.5 hover:bg-provecho-light disabled:opacity-50"
          >
            <CheckCheck className="w-4 h-4" aria-hidden="true" />
            <span>{t.notifMarkAllRead}</span>
          </button>
        </div>

        {notice && <FormAlert tone="info">{notice} <Link href="/login" className="underline font-semibold">{t.notifSignInLink}</Link></FormAlert>}

        {!notice && (
          <div role="tablist" aria-label={t.notifShow} className="inline-flex rounded-full border border-emerald-100 bg-white p-1 text-sm font-semibold">
            {(['all', 'unread'] as const).map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={`px-4 py-1.5 rounded-full ${filter === f ? 'bg-provecho-primary text-white' : 'text-provecho-muted'}`}
              >
                {f === 'all' ? t.notifAll : `${t.notifUnread}${unread ? ` (${unread})` : ''}`}
              </button>
            ))}
          </div>
        )}

        <ul className="bg-white rounded-3xl border border-emerald-100 divide-y divide-emerald-100 overflow-hidden">
          {loaded && shown.length === 0 && (
            <li className="p-6 text-sm text-provecho-muted">
              {filter === 'unread' ? t.notifNothingUnread : t.notifNone}
            </li>
          )}
          {shown.map((n) => {
            const tone = toneFor(n.type);
            const inner = (
              <div className="flex gap-3">
                <span className={`mt-0.5 shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${TONE_CLASS[tone]}`} aria-hidden="true">
                  {tone === 'safety' ? <ShieldAlert className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-provecho-text flex flex-wrap items-center gap-2">
                    {n.title}
                    {!n.is_read && <span className="text-[0.65rem] font-bold uppercase tracking-wide bg-provecho-primary text-white rounded-full px-2 py-0.5">{t.notifNew}</span>}
                  </p>
                  <p className="text-sm text-provecho-muted mt-1">{n.body}</p>
                  <p className="text-xs text-provecho-muted mt-2">{timeAgo(n.created_at, Date.now(), t)}</p>
                </div>
              </div>
            );
            return (
              <li key={n.id} className={n.is_read ? 'opacity-80' : 'bg-provecho-light/40'}>
                {n.action_url ? (
                  <Link href={n.action_url} onClick={() => open(n)} className="block p-5 hover:bg-provecho-light/60 focus-visible:bg-provecho-light/60">
                    {inner}
                  </Link>
                ) : (
                  <button type="button" onClick={() => open(n)} className="block w-full text-left p-5">
                    {inner}
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        {prefs && (
          <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4" aria-labelledby="prefs-title">
            <h2 id="prefs-title" className="text-xl font-semibold">{t.prefsTitle}</h2>
            {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
            <ul className="divide-y divide-emerald-50">
              {SWITCHES.filter((s) => s.key !== 'nearby_food_alerts' || prefs.role === 'receiver').map((s) => (
                <li key={s.key} className="py-3 flex items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold flex items-center gap-2">
                      {s.key === 'email_enabled' && <Mail className="w-4 h-4 text-provecho-primary" aria-hidden="true" />}
                      {s.label}
                    </p>
                    <p className="text-sm text-provecho-muted">{s.hint}</p>
                    {s.key === 'email_enabled' && !prefs.email_configured && (
                      <p className="text-sm text-amber-800 mt-1">{t.prefEmailOff}</p>
                    )}
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={Boolean(prefs[s.key])}
                      onChange={(e) => toggle(s.key, e.target.checked)}
                      aria-label={s.label}
                    />
                    <span className="w-11 h-6 rounded-full bg-slate-300 peer-checked:bg-provecho-primary peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-provecho-primary transition-colors" />
                    <span className="absolute left-0.5 top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
                  </label>
                </li>
              ))}
              <PushToggle
                enabled={Boolean(prefs.push_enabled)}
                serverReady={Boolean(prefs.push_configured)}
                onChange={(on) => setPrefs({ ...prefs, push_enabled: on })}
                onMessage={setMsg}
              />
            </ul>
            <p className="text-sm text-provecho-muted flex gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              {t.prefAlways}
            </p>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
