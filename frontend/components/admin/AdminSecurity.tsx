'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { FormAlert } from '@/components/FormAlert';
import { useApp } from '@/components/AppContext';
import { localeFor, tr, trf } from '@/services/i18n-labels';

const RULE_LABEL: Record<string, string> = {
  readNotificationsDays: 'Read notifications',
  allNotificationsDays: 'All notifications',
  handoverCodesDays: 'Pickup and delivery codes after a handover ends',
  taskDeclinesDays: 'Tasks a volunteer passed on',
  listingEventsDays: 'Background listing events',
  emailQueueDays: 'Email queue records',
  exactAddressDays: 'Exact pickup address and GPS of finished donations (area kept)',
  auditLogDays: 'Admin audit log',
};

const RESULT_LABEL: Record<string, string> = {
  notifications_deleted: 'notifications deleted',
  handover_codes_cleared: 'handover codes cleared',
  task_declines_deleted: 'task passes deleted',
  listing_events_deleted: 'listing events deleted',
  addresses_blurred: 'addresses blurred',
  emails_deleted: 'email records deleted',
  audit_logs_deleted: 'audit entries deleted',
};

const fmt = (d: string, loc = 'en-IN') => new Date(d).toLocaleString(loc, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Security alerts worked out from the site's own data, and the data retention clean-up. */
export function AdminSecurity() {
  const { lang } = useApp();
  const T = (s: string) => tr(lang, s);
  const [alerts, setAlerts] = useState<any[] | null>(null);
  const [retention, setRetention] = useState<any>(null);
  const [email, setEmail] = useState<any>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [a, r, e] = await Promise.all([apiRequest<any[]>('/admin/security-alerts'), apiRequest('/admin/privacy/retention'), apiRequest('/admin/email/status').catch(() => null)]);
      setAlerts(a);
      setRetention(r);
      setEmail(e);
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || T('Could not load security alerts.') });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiRequest('/admin/privacy/retention/run', { method: 'POST' });
      setMsg(res.skipped ? { tone: 'success', text: T('A clean-up is already running.') } : { tone: 'success', text: T('Clean-up finished.') });
      await load();
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || T('Could not run the clean-up.') });
    } finally {
      setBusy(false);
    }
  };

  const summary = (m: Record<string, number>) =>
    Object.entries(m)
      .map(([k, v]) => `${v} ${RESULT_LABEL[k] ? T(RESULT_LABEL[k]) : k}`)
      .join(', ');

  return (
    <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-5">
      <h2 className="text-xl font-semibold flex items-center gap-2">
        <ShieldAlert className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> {T('Security alerts')}
      </h2>
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      {alerts === null && <p className="text-sm text-provecho-muted">{T('Loading…')}</p>}
      {alerts?.length === 0 && <p className="text-sm text-provecho-muted">{T('Nothing needs a look right now.')}</p>}
      {alerts && alerts.length > 0 && (
        <ul className="space-y-2">
          {alerts.map((a, i) => (
            <li
              key={`${a.kind}-${i}`}
              className={`rounded-2xl border p-3 text-sm ${a.severity === 'high' ? 'border-red-200 bg-red-50 text-red-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}
            >
              <p className="font-semibold">
                {trf(lang, a.severity === 'high' ? 'High: {title}' : 'Check: {title}', { title: a.title })}
              </p>
              <p>
                {a.detail}
                {a.at ? ` (${fmt(a.at, localeFor(lang))})` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}

      {email && (
        <div className="space-y-1">
          <h3 className="font-semibold">{T('Email notifications')}</h3>
          {email.configured ? (
            <p className="text-sm text-provecho-muted">
              {trf(lang, 'Email is on. Last 24 hours: {sent} sent, {queued} waiting, {failed} failed.', { sent: email.last24h.sent, queued: email.last24h.queued, failed: email.last24h.failed })}
              {email.last_failure ? ` ${trf(lang, 'Last failure: {error}', { error: email.last_failure.last_error })}` : ''}
            </p>
          ) : (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-2xl p-3">
              {trf(lang, 'Email is off, so no email is sent ({n} skipped in the last 24 hours). Notifications still appear in the app. To turn it on, set SMTP_HOST, SMTP_USER and SMTP_PASS (and optionally EMAIL_FROM) on the backend; see docs/notifications.md.', { n: email.last24h.skipped })}
            </p>
          )}
        </div>
      )}

      <div className="space-y-2">
        <h3 className="font-semibold">{T('Personal data clean-up')}</h3>
        <p className="text-sm text-provecho-muted">
          {T('Runs by itself once a day. Food safety reports, reviews and the delivery fund ledger are kept.')}
        </p>
        {retention && (
          <>
            <ul className="text-sm grid sm:grid-cols-2 gap-x-6 gap-y-1">
              {Object.entries(retention.rules as Record<string, number>).map(([k, days]) => (
                <li key={k} className="flex justify-between gap-3 border-b border-emerald-50 py-1">
                  <span>{RULE_LABEL[k] ? T(RULE_LABEL[k]) : k}</span>
                  <span className="text-provecho-muted whitespace-nowrap">{days >= 365 ? trf(lang, '{n} yr', { n: Math.round(days / 365) }) : trf(lang, '{n} days', { n: days })}</span>
                </li>
              ))}
            </ul>
            <p className="text-sm text-provecho-muted">
              {retention.last_run
                ? trf(lang, 'Last run {when}{auto}: {summary}.', { when: fmt(retention.last_run.created_at, localeFor(lang)), auto: retention.last_run.automatic ? T(' (automatic)') : '', summary: summary(retention.last_run.metadata) })
                : T('Not run yet.')}
            </p>
          </>
        )}
        <button type="button" className="btn-secondary !py-2" disabled={busy} onClick={run}>
          {busy ? T('Running…') : T('Run clean-up now')}
        </button>
      </div>
    </section>
  );
}
