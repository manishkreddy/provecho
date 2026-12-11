'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { FormAlert } from '@/components/FormAlert';
import { ConfirmDialog } from '@/components/ConfirmDialog';

const CATEGORY_LABEL: Record<string, string> = {
  spoiled: 'Spoiled food',
  smell_or_appearance: 'Smell or appearance',
  damaged_packaging: 'Damaged packaging',
  incorrect_information: 'Wrong information',
  unsafe_storage_or_transport: 'Unsafe storage or transport',
  suspected_illness: 'Suspected illness',
  other: 'Other',
};

const STATUS_LABEL: Record<string, string> = {
  reported: 'Reported',
  batch_suspended: 'Batch suspended',
  receivers_notified: 'Receivers notified',
  under_investigation: 'Under investigation',
  escalated_to_authorities: 'Escalated to authorities',
  resolved: 'Resolved',
  closed: 'Closed',
};

// Statuses an admin can choose by hand (suspension has its own button).
const SETTABLE = ['under_investigation', 'escalated_to_authorities', 'resolved', 'closed'];

const SEVERITY_CLASS: Record<string, string> = {
  high: 'bg-red-100 text-red-800',
  medium: 'bg-amber-100 text-amber-900',
  low: 'bg-slate-100 text-slate-700',
};

const when = (v?: string | null) => (v ? new Date(v).toLocaleString() : '—');

export function AdminIncidents() {
  const [items, setItems] = useState<any[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await apiRequest<any[]>('/admin/incidents'));
    } catch (err: any) {
      setError(err?.message || 'Could not load food safety reports.');
    }
  }, []);

  useEffect(() => {
    load();
    const fromLink = new URLSearchParams(window.location.search).get('incident');
    if (fromLink) setOpenId(fromLink);
  }, [load]);

  const open = items?.filter((i) => !['resolved', 'closed'].includes(i.status)).length ?? 0;

  return (
    <section id="incidents" className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-red-600" aria-hidden="true" />
          Food Safety Incidents
        </h2>
        {items && <span className="text-sm text-provecho-muted">{open} open</span>}
      </div>
      {error && <FormAlert tone="error">{error}</FormAlert>}
      {items === null && !error && <p className="text-sm text-provecho-muted">Loading…</p>}
      {items?.length === 0 && <p className="text-sm text-provecho-muted">No food safety reports.</p>}
      {items && items.length > 0 && (
        <ul className="divide-y divide-emerald-100">
          {items.map((i) => (
            <li key={i.id} className="py-3">
              <button
                type="button"
                onClick={() => setOpenId(openId === i.id ? null : i.id)}
                aria-expanded={openId === i.id}
                className="w-full text-left flex flex-wrap items-center justify-between gap-3 touch-target"
              >
                <span className="space-y-0.5">
                  <span className="block font-bold">
                    {i.reference} · {i.listing_title}
                  </span>
                  <span className="block text-sm text-provecho-muted">
                    {CATEGORY_LABEL[i.category] ?? i.category} · {i.donor_display_name ?? 'Unknown donor'} · reported{' '}
                    {when(i.created_at)} · {i.affected_receivers_count} receiver(s) affected
                    {i.auto_suspended ? ' · auto-paused' : ''}
                    {i.donor_posting_restricted ? ' · donor paused' : ''}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold capitalize ${SEVERITY_CLASS[i.severity]}`}>
                    {i.severity}
                  </span>
                  <span className="tag">{STATUS_LABEL[i.status] ?? i.status}</span>
                  {openId === i.id ? <ChevronUp className="w-4 h-4" aria-hidden="true" /> : <ChevronDown className="w-4 h-4" aria-hidden="true" />}
                </span>
              </button>
              {openId === i.id && <IncidentDetail id={i.id} onChanged={load} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function IncidentDetail({ id, onChanged }: { id: string; onChanged: () => void }) {
  const [data, setData] = useState<any>(null);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmSuspend, setConfirmSuspend] = useState(false);
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState('');
  const [authorityName, setAuthorityName] = useState('');
  const [authorityReference, setAuthorityReference] = useState('');
  const [findings, setFindings] = useState('');
  const [resolution, setResolution] = useState('');
  const [restrictReason, setRestrictReason] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await apiRequest(`/admin/incidents/${id}`));
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not load this incident.' });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ tone: 'success', text: success });
      setNotes('');
      await load();
      onChanged();
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'That did not save. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  if (!data) return <p className="text-sm text-provecho-muted py-3">{msg ? msg.text : 'Loading…'}</p>;
  const inc = data.incident;
  const closed = inc.status === 'closed';
  const donorPaused = Boolean(inc.donor_posting_restricted_at);

  return (
    <div className="mt-3 space-y-5 rounded-2xl bg-provecho-bg border border-emerald-100 p-4 text-sm">
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-1">
          <h3 className="font-bold">What was reported</h3>
          <p>{inc.description}</p>
          <p className="text-provecho-muted">
            Food eaten: <strong>{inc.food_consumed}</strong> · Someone unwell: <strong>{inc.someone_unwell}</strong>
          </p>
          <p className="text-provecho-muted">
            Reporter: {inc.reporter_name ?? 'deleted account'} ({inc.reporter_email ?? '—'}), {inc.reporter_role},
            linked to this food as: <strong>{inc.reporter_connection}</strong>
          </p>
        </div>
        <div className="space-y-1">
          <h3 className="font-bold">Donor</h3>
          <p>
            {inc.donor_display_name} · {inc.donor_name} ({inc.donor_email ?? '—'})
          </p>
          <p className="text-provecho-muted">
            Batch {String(inc.batch_id).slice(0, 8).toUpperCase()} · Donor explanation:{' '}
            {inc.donor_response ? <q>{inc.donor_response}</q> : 'none yet'}
          </p>
          {donorPaused && (
            <p className="text-red-700">Paused from publishing: {inc.donor_posting_restriction_reason}</p>
          )}
          {inc.authority_reference && (
            <p>
              Escalated to {inc.authority_name} (ref {inc.authority_reference}) on {when(inc.authority_notified_at)}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="font-bold">Batch trail</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="text-xs uppercase text-provecho-muted">
              <tr>
                <th className="py-1 pr-3">Listing</th>
                <th className="py-1 pr-3">Status</th>
                <th className="py-1 pr-3">Prepared</th>
                <th className="py-1 pr-3">Safe until</th>
                <th className="py-1 pr-3">Storage</th>
                <th className="py-1">Left / collected</th>
              </tr>
            </thead>
            <tbody>
              {data.batch.listings.map((l: any) => (
                <tr key={l.id} className="border-t border-emerald-50">
                  <td className="py-1.5 pr-3">{l.title}</td>
                  <td className="py-1.5 pr-3">{l.status}</td>
                  <td className="py-1.5 pr-3">{when(l.prepared_at)}</td>
                  <td className="py-1.5 pr-3">{when(l.safe_until)}</td>
                  <td className="py-1.5 pr-3">
                    {String(l.storage_method ?? '—').replace(/_/g, ' ')}
                    {l.temperature_celsius != null ? ` (${l.temperature_celsius}°C)` : ''}
                  </td>
                  <td className="py-1.5">
                    {l.available_quantity} / {l.collected_quantity} {l.quantity_unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="text-xs uppercase text-provecho-muted">
              <tr>
                <th className="py-1 pr-3">Receiver</th>
                <th className="py-1 pr-3">Request</th>
                <th className="py-1 pr-3">Pickup</th>
                <th className="py-1 pr-3">Volunteer</th>
                <th className="py-1">Picked up / delivered</th>
              </tr>
            </thead>
            <tbody>
              {data.batch.handovers.length === 0 && (
                <tr>
                  <td className="py-1.5 text-provecho-muted" colSpan={5}>No requests on this batch.</td>
                </tr>
              )}
              {data.batch.handovers.map((h: any) => (
                <tr key={h.claim_id} className="border-t border-emerald-50">
                  <td className="py-1.5 pr-3">
                    {h.receiver_org_name} ({h.receiver_contact}, {h.receiver_email})
                  </td>
                  <td className="py-1.5 pr-3">{h.claim_status} · {h.requested_quantity}</td>
                  <td className="py-1.5 pr-3">{h.pickup_status ?? '—'}{h.is_direct_collection === false ? ' (volunteer)' : ''}</td>
                  <td className="py-1.5 pr-3">{h.volunteer_name ? `${h.volunteer_name} (${h.volunteer_email})` : '—'}</td>
                  <td className="py-1.5">{when(h.picked_up_at)} / {when(h.delivered_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-1">
        <h3 className="font-bold">History</h3>
        <ol className="space-y-1">
          {data.actions.map((a: any) => (
            <li key={a.id}>
              <span className="text-provecho-muted">{when(a.created_at)}</span> · {a.action.replace(/_/g, ' ')}
              {a.actor_name ? ` by ${a.actor_name}` : a.action === 'reported' ? '' : ' (automatic)'}
              {a.notes ? ` — ${a.notes}` : ''}
            </li>
          ))}
        </ol>
        {data.relatedIncidents.length > 0 && (
          <p className="text-provecho-muted">
            Other reports on this batch or donor: {data.relatedIncidents.map((r: any) => `${r.reference} (${STATUS_LABEL[r.status]})`).join(', ')}
          </p>
        )}
      </div>

      {!closed && (
        <div className="space-y-4 border-t border-emerald-100 pt-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmSuspend(true)}
              className="touch-target px-4 py-2 rounded-xl bg-red-600 text-white font-semibold"
            >
              Suspend batch and alert receivers
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1">
              <span className="font-semibold">Change status</span>
              <select className="field touch-target" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">Keep as {STATUS_LABEL[inc.status]}</option>
                {SETTABLE.map((s) => (
                  <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold">Note for the record</span>
              <input className="field touch-target" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} />
            </label>
            {status === 'escalated_to_authorities' && (
              <>
                <p className="md:col-span-2 text-provecho-muted">
                  Only choose this after you have contacted the authority yourself. Provecho does not contact them for you.
                </p>
                <label className="space-y-1">
                  <span className="font-semibold">Authority you contacted</span>
                  <input className="field touch-target" value={authorityName} onChange={(e) => setAuthorityName(e.target.value)} placeholder="e.g. Designated Officer, FSSAI Karnataka" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold">Their reference number</span>
                  <input className="field touch-target" value={authorityReference} onChange={(e) => setAuthorityReference(e.target.value)} />
                </label>
              </>
            )}
            <label className="space-y-1 md:col-span-2">
              <span className="font-semibold">Investigation findings</span>
              <textarea className="field min-h-20" value={findings} onChange={(e) => setFindings(e.target.value)} placeholder={inc.findings ?? ''} />
            </label>
            {(status === 'resolved' || status === 'closed') && (
              <label className="space-y-1 md:col-span-2">
                <span className="font-semibold">Outcome</span>
                <textarea className="field min-h-20" value={resolution} onChange={(e) => setResolution(e.target.value)} />
              </label>
            )}
          </div>
          <button
            type="button"
            disabled={busy}
            className="btn-primary"
            onClick={() =>
              act(
                () =>
                  apiRequest(`/admin/incidents/${id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({
                      status: status || undefined,
                      notes: notes || undefined,
                      authorityName: authorityName || undefined,
                      authorityReference: authorityReference || undefined,
                      findings: findings || undefined,
                      resolution: resolution || undefined,
                    }),
                  }),
                'Saved.',
              )
            }
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            Save update
          </button>

          {inc.donor_user_id && (
            <div className="space-y-2 border-t border-emerald-100 pt-4">
              <h3 className="font-bold">Donor publishing</h3>
              {donorPaused ? (
                <button
                  type="button"
                  disabled={busy}
                  className="touch-target px-4 py-2 rounded-xl border border-provecho-primary text-provecho-primary font-semibold"
                  onClick={() =>
                    act(
                      () =>
                        apiRequest(`/admin/users/${inc.donor_user_id}/posting`, {
                          method: 'PATCH',
                          body: JSON.stringify({ restricted: false, incidentId: id }),
                        }),
                      'The donor can publish again.',
                    )
                  }
                >
                  Let this donor publish again
                </button>
              ) : (
                <div className="flex flex-wrap items-end gap-2">
                  <label className="space-y-1 flex-1 min-w-60">
                    <span className="font-semibold">Reason (the donor will see it)</span>
                    <input className="field touch-target" value={restrictReason} onChange={(e) => setRestrictReason(e.target.value)} />
                  </label>
                  <button
                    type="button"
                    disabled={busy || !restrictReason.trim()}
                    className="touch-target px-4 py-2 rounded-xl border border-red-200 text-red-700 font-semibold"
                    onClick={() =>
                      act(
                        () =>
                          apiRequest(`/admin/users/${inc.donor_user_id}/posting`, {
                            method: 'PATCH',
                            body: JSON.stringify({ restricted: true, reason: restrictReason.trim(), incidentId: id }),
                          }),
                        'New donations from this donor are paused until you lift it.',
                      )
                    }
                  >
                    Pause new donations from this donor
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmSuspend}
        tone="danger"
        title="Suspend this batch?"
        body="Every listing in this batch is paused, requests not yet collected are cancelled, and receivers who got the food are sent a food safety alert. The donor is told it is being checked."
        confirmLabel="Suspend batch"
        onConfirm={() => {
          setConfirmSuspend(false);
          act(
            () => apiRequest(`/admin/incidents/${id}/suspend-batch`, { method: 'POST', body: JSON.stringify({}) }),
            'Batch suspended and the people involved were notified.',
          );
        }}
        onCancel={() => setConfirmSuspend(false)}
      />
    </div>
  );
}
