'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Scale } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { FormAlert } from '@/components/FormAlert';
import { Stars } from '@/components/Stars';
import { REVIEW_CRITERIA } from '@/lib/reviews';

/** Review disputes raised by donors. Uphold hides the review; reject keeps it. */
export function AdminReviewDisputes() {
  const [items, setItems] = useState<any[] | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await apiRequest<any[]>('/admin/review-disputes'));
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not load review disputes.' });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const decide = async (d: any, decision: 'upheld' | 'rejected') => {
    setBusy(d.id);
    setMsg(null);
    try {
      await apiRequest(`/admin/review-disputes/${d.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, note: notes[d.id]?.trim() || undefined }),
      });
      setMsg({
        tone: 'success',
        text: decision === 'upheld' ? 'Dispute upheld. The review is hidden and no longer counts.' : 'Dispute rejected. The review stays.',
      });
      await load();
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not save that decision.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4" aria-labelledby="disputes-heading">
      <h2 id="disputes-heading" className="text-xl font-bold flex items-center gap-2">
        <Scale className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> Review disputes
        {items && items.length > 0 && <span className="text-sm font-normal text-provecho-muted">({items.length} open)</span>}
      </h2>
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      {items && items.length === 0 && <p className="text-sm text-provecho-muted">No open disputes.</p>}
      <ul className="divide-y divide-emerald-100">
        {items?.map((d) => (
          <li key={d.id} className="py-4 space-y-2">
            <p className="font-semibold">
              {d.donor_name ?? 'Donor'} disputes a review from {d.receiver_org_name ?? 'a receiver'} on &quot;{d.listing_title}&quot;
            </p>
            <p className="flex items-center gap-2 text-sm">
              <Stars value={Number(d.overall)} /> <strong>{Number(d.overall).toFixed(2)}</strong>
              <span className="text-provecho-muted">{REVIEW_CRITERIA.map((c) => `${c.label} ${d[c.key]}`).join(' • ')}</span>
            </p>
            {d.comment && <p className="text-sm rounded-xl bg-provecho-tint px-3 py-2">Review: {d.comment}</p>}
            <p className="text-sm rounded-xl bg-amber-50 px-3 py-2">Donor says: {d.reason}</p>
            <label className="block space-y-1">
              <span className="text-sm font-semibold">Note to the donor (optional)</span>
              <input
                className="field"
                maxLength={1000}
                value={notes[d.id] ?? ''}
                onChange={(e) => setNotes((n) => ({ ...n, [d.id]: e.target.value }))}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary !py-2 text-sm" disabled={busy === d.id} onClick={() => decide(d, 'upheld')}>
                Uphold: hide review
              </button>
              <button type="button" className="btn-secondary !py-2 text-sm" disabled={busy === d.id} onClick={() => decide(d, 'rejected')}>
                Reject: keep review
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
