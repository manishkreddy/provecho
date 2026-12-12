'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { FormAlert } from '@/components/FormAlert';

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

const fmt = (d: string) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Security alerts worked out from the site's own data, and the data retention clean-up. */
export function AdminSecurity() {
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
      setMsg({ tone: 'error', text: err?.message || 'Could not load security alerts.' });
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
      setMsg(res.skipped ? { tone: 'success', text: 'A clean-up is already running.' } : { tone: 'success', text: 'Clean-up finished.' });
      await load();
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not run the clean-up.' });
    } finally {
      setBusy(false);
    }
  };

  const summary = (m: Record<string, number>) =>
    Object.entries(m)
      .map(([k, v]) => `${v} ${RESULT_LABEL[k] ?? k}`)
      .join(', ');

  return (
    <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-5">
      <h2 className="text-xl font-semibold flex items-center gap-2">
        <ShieldAlert className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> Security alerts
      </h2>
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      {alerts === null && <p className="text-sm text-provecho-muted">Loading…</p>}
      {alerts?.length === 0 && <p className="text-sm text-provecho-muted">Nothing needs a look right now.</p>}
      {alerts && alerts.length > 0 && (
        <ul className="space-y-2">
          {alerts.map((a, i) => (
            <li
              key={`${a.kind}-${i}`}
              className={`rounded-2xl border p-3 text-sm ${a.severity === 'high' ? 'border-red-200 bg-red-50 text-red-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}
            >
              <p className="font-semibold">
                {a.severity === 'high' ? 'High: ' : 'Check: '}
                {a.title}
              </p>
              <p>
                {a.detail}
                {a.at ? ` (${fmt(a.at)})` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}

      {email && (
        <div className="space-y-1">
          <h3 className="font-semibold">Email notifications</h3>
          {email.configured ? (
            <p className="text-sm text-provecho-muted">
              Email is on. Last 24 hours: {email.last24h.sent} sent, {email.last24h.queued} waiting, {email.last24h.failed} failed.
              {email.last_failure ? ` Last failure: ${email.last_failure.last_error}` : ''}
            </p>
          ) : (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-2xl p-3">
              Email is off, so no email is sent ({email.last24h.skipped} skipped in the last 24 hours). Notifications still appear in the app. To turn it on, set SMTP_HOST, SMTP_USER and SMTP_PASS (and optionally EMAIL_FROM) on the backend; see docs/notifications.md.
            </p>
          )}
        </div>
      )}

      <div className="space-y-2">
        <h3 className="font-semibold">Personal data clean-up</h3>
        <p className="text-sm text-provecho-muted">
          Runs by itself once a day. Food safety reports, reviews and the delivery fund ledger are kept.
        </p>
        {retention && (
          <>
            <ul className="text-sm grid sm:grid-cols-2 gap-x-6 gap-y-1">
              {Object.entries(retention.rules as Record<string, number>).map(([k, days]) => (
                <li key={k} className="flex justify-between gap-3 border-b border-emerald-50 py-1">
                  <span>{RULE_LABEL[k] ?? k}</span>
                  <span className="text-provecho-muted whitespace-nowrap">{days >= 365 ? `${Math.round(days / 365)} yr` : `${days} days`}</span>
                </li>
              ))}
            </ul>
            <p className="text-sm text-provecho-muted">
              {retention.last_run
                ? `Last run ${fmt(retention.last_run.created_at)}${retention.last_run.automatic ? ' (automatic)' : ''}: ${summary(retention.last_run.metadata)}.`
                : 'Not run yet.'}
            </p>
          </>
        )}
        <button type="button" className="btn-secondary !py-2" disabled={busy} onClick={run}>
          {busy ? 'Running…' : 'Run clean-up now'}
        </button>
      </div>
    </section>
  );
}
