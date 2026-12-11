'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Bike, Check, X } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { FormAlert } from '@/components/FormAlert';

/**
 * Volunteer approvals. A volunteer can't see open pickups or take one (and so
 * never sees a donor's exact address) until approved here.
 */
export function AdminVolunteers() {
  const [items, setItems] = useState<any[] | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await apiRequest<any[]>('/admin/volunteers'));
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not load volunteers.' });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (v: any, status: 'verified' | 'rejected' | 'suspended') => {
    const reason = reasons[v.user_id]?.trim();
    if (status !== 'verified' && !reason) {
      setMsg({ tone: 'error', text: `Add a reason before you ${status === 'rejected' ? 'reject' : 'suspend'} ${v.full_name}.` });
      return;
    }
    setBusy(v.user_id);
    setMsg(null);
    try {
      const res = await apiRequest<{ releasedPickups: number }>(`/admin/volunteers/${v.user_id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reason }),
      });
      setMsg({
        tone: 'success',
        text:
          status === 'verified'
            ? `${v.full_name} is approved and can take pickups.`
            : `${v.full_name} can no longer take pickups.${res.releasedPickups ? ` ${res.releasedPickups} pickup(s) went back to the open list.` : ''}`,
      });
      await load();
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not save that decision.' });
    } finally {
      setBusy(null);
    }
  };

  const pending = items?.filter((v) => v.verification_status === 'pending') ?? [];
  const others = items?.filter((v) => v.verification_status !== 'pending') ?? [];

  const row = (v: any) => (
    <li key={v.user_id} className="py-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="font-bold">{v.full_name}</p>
        <p className="text-sm text-provecho-muted">
          {v.email} · {v.city} · {String(v.vehicle_type).replace(/_/g, ' ')} · joined {new Date(v.joined_at).toLocaleDateString()}
          {v.completed_tasks_count ? ` · ${v.completed_tasks_count} deliveries` : ''}
        </p>
        {v.rejection_reason && v.verification_status !== 'verified' && (
          <p className="text-sm text-red-700">Reason: {v.rejection_reason}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="tag capitalize">{v.verification_status}</span>
        {v.verification_status !== 'verified' && (
          <button
            type="button"
            disabled={busy === v.user_id}
            onClick={() => decide(v, 'verified')}
            className="touch-target px-4 py-2 rounded-xl bg-provecho-primary text-white text-sm font-semibold flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" aria-hidden="true" /> Approve
          </button>
        )}
        {v.verification_status !== 'rejected' && v.verification_status !== 'suspended' && (
          <>
            <label className="sr-only" htmlFor={`reason-${v.user_id}`}>Reason for {v.full_name}</label>
            <input
              id={`reason-${v.user_id}`}
              className="field touch-target !w-48 !py-2"
              placeholder="Reason (if declining)"
              value={reasons[v.user_id] ?? ''}
              onChange={(e) => setReasons({ ...reasons, [v.user_id]: e.target.value })}
            />
            <button
              type="button"
              disabled={busy === v.user_id}
              onClick={() => decide(v, v.verification_status === 'verified' ? 'suspended' : 'rejected')}
              className="touch-target px-4 py-2 rounded-xl border border-red-200 text-red-700 text-sm font-semibold flex items-center gap-1.5"
            >
              <X className="w-4 h-4" aria-hidden="true" /> {v.verification_status === 'verified' ? 'Suspend' : 'Reject'}
            </button>
          </>
        )}
      </div>
    </li>
  );

  return (
    <section id="volunteers" className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
      <h2 className="text-xl font-bold flex items-center gap-2">
        <Bike className="w-5 h-5 text-provecho-primary" aria-hidden="true" />
        Volunteer Approvals
      </h2>
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      {items === null && !msg && <p className="text-sm text-provecho-muted">Loading…</p>}
      {items && pending.length === 0 && <p className="text-sm text-provecho-muted">No volunteers waiting for approval.</p>}
      {pending.length > 0 && <ul className="divide-y divide-emerald-100">{pending.map(row)}</ul>}
      {others.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-provecho-primary touch-target">
            All other volunteers ({others.length})
          </summary>
          <ul className="divide-y divide-emerald-100">{others.map(row)}</ul>
        </details>
      )}
    </section>
  );
}
