'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { FormAlert } from '@/components/FormAlert';
import { useApp } from '@/components/AppContext';
import { localeFor, tr, trf } from '@/services/i18n-labels';

const fmt = (d: string, loc = 'en-IN') => new Date(d).toLocaleString(loc, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const label = (action: string) => action.replace(/_/g, ' ');

function details(meta: Record<string, unknown> | null) {
  if (!meta || Object.keys(meta).length === 0) return '';
  return Object.entries(meta)
    .slice(0, 4)
    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
    .join(' · ');
}

/** Read-only view of the audit log: who did what, and when. */
export function AdminAuditLog() {
  const { lang } = useApp();
  const T = (s: string) => tr(lang, s);
  const [data, setData] = useState<{ entries: any[]; actions: { action: string; count: number }[] } | null>(null);
  const [action, setAction] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(async (selected: string, before?: string) => {
    const params = new URLSearchParams({ limit: '50' });
    if (selected) params.set('action', selected);
    if (before) params.set('before', before);
    try {
      const res = await apiRequest(`/admin/audit-logs?${params}`);
      setData((prev) => (before && prev ? { ...res, entries: [...prev.entries, ...res.entries] } : res));
      setError(null);
    } catch (err: any) {
      setError(err?.message || T('Could not load the audit log.'));
    }
  }, []);

  useEffect(() => {
    load(action);
  }, [load, action]);

  const more = async () => {
    const last = data?.entries[data.entries.length - 1];
    if (!last) return;
    setLoadingMore(true);
    await load(action, last.created_at);
    setLoadingMore(false);
  };

  return (
    <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <ScrollText className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> {T('Audit log')}
        </h2>
        <label className="text-sm space-y-1">
          <span className="font-semibold block">{T('Show')}</span>
          <select className="field !py-2" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">{T('All actions')}</option>
            {data?.actions.map((a) => (
              <option key={a.action} value={a.action}>
                {label(a.action)} ({a.count})
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <FormAlert tone="error">{error}</FormAlert>}
      {data && data.entries.length === 0 && <p className="text-sm text-provecho-muted">{T('No entries.')}</p>}
      {data && data.entries.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-provecho-muted">
              <tr>
                <th className="py-2 pr-3 font-semibold">{T('When')}</th>
                <th className="py-2 pr-3 font-semibold">{T('Who')}</th>
                <th className="py-2 pr-3 font-semibold">{T('What')}</th>
                <th className="py-2 font-semibold">{T('Details')}</th>
              </tr>
            </thead>
            <tbody>
              {data.entries.map((e) => (
                <tr key={e.id} className="border-t border-emerald-50 align-top">
                  <td className="py-2 pr-3 whitespace-nowrap">{fmt(e.created_at, localeFor(lang))}</td>
                  <td className="py-2 pr-3">{e.actor_name ?? T('System')}{e.actor_role ? <span className="text-provecho-muted"> ({e.actor_role})</span> : null}</td>
                  <td className="py-2 pr-3 capitalize">{label(e.action)}</td>
                  <td className="py-2 text-provecho-muted break-words max-w-md">{details(e.metadata)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && data.entries.length >= 50 && data.entries.length % 50 === 0 && (
        <button type="button" className="btn-secondary !py-2" disabled={loadingMore} onClick={more}>
          {loadingMore ? T('Loading…') : T('Show older')}
        </button>
      )}
    </section>
  );
}
