'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { FormAlert } from './FormAlert';

/** Indian date order and a 12-hour clock without seconds, e.g. 16 Dec 2026, 6:13 am. */
const WHEN: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' };

const CATEGORY_LABEL: Record<string, string> = {
  spoiled: 'Food seemed spoiled',
  smell_or_appearance: 'Unusual smell or appearance',
  damaged_packaging: 'Damaged packaging',
  incorrect_information: 'Wrong food information',
  unsafe_storage_or_transport: 'Storage or transport',
  suspected_illness: 'Possible illness',
  other: 'Other concern',
};

const STATUS_LABEL: Record<string, string> = {
  reported: 'Being reviewed',
  batch_suspended: 'Paused while checked',
  receivers_notified: 'Paused while checked',
  under_investigation: 'Under investigation',
  escalated_to_authorities: 'Referred to food safety authority',
  resolved: 'Resolved',
  closed: 'Closed',
};

/**
 * Food safety reports about this donor's food, without saying who reported
 * them, plus a box to give their side. Renders nothing when there are none.
 */
export function DonorSafetyReviews() {
  const [data, setData] = useState<{ incidents: any[]; postingRestricted: boolean; postingRestrictionReason: string | null } | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await apiRequest('/incidents/about-my-donations'));
    } catch {
      setData(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!data || (data.incidents.length === 0 && !data.postingRestricted)) return null;

  const send = async (id: string) => {
    const response = drafts[id]?.trim();
    if (!response) return;
    setMsg(null);
    try {
      await apiRequest(`/incidents/${id}/donor-response`, { method: 'POST', body: JSON.stringify({ response }) });
      setMsg({ tone: 'success', text: 'Thanks. Your explanation was added and our team has been told.' });
      setDrafts({ ...drafts, [id]: '' });
      load();
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not send. Please try again.' });
    }
  };

  return (
    <section className="bg-white rounded-3xl border border-red-100 p-6 space-y-4">
      <h2 className="text-xl font-bold flex items-center gap-2">
        <ShieldAlert className="w-5 h-5 text-red-600" aria-hidden="true" />
        Food safety reviews
      </h2>
      {data.postingRestricted && (
        <FormAlert tone="error" title="New donations are paused on your account">
          {data.postingRestrictionReason ? `${data.postingRestrictionReason}. ` : ''}
          You can still save drafts. This is temporary while a report is reviewed, and is not a finding against you.
        </FormAlert>
      )}
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      <ul className="divide-y divide-emerald-100">
        {data.incidents.map((i) => (
          <li key={i.id} className="py-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold">
                {i.reference} · {i.listing_title}
              </p>
              <span className="tag">{STATUS_LABEL[i.status] ?? i.status}</span>
            </div>
            <p className="text-sm text-provecho-muted">
              {CATEGORY_LABEL[i.category] ?? i.category} · reported {new Date(i.created_at).toLocaleString('en-IN', WHEN)}
            </p>
            {i.donor_response && (
              <p className="text-sm">
                Your explanation: <q>{i.donor_response}</q>
              </p>
            )}
            {i.status !== 'closed' && (
              <div className="flex flex-wrap items-end gap-2">
                <label className="flex-1 min-w-60 space-y-1">
                  <span className="text-sm font-semibold">{i.donor_response ? 'Update your explanation' : 'Add your explanation'}</span>
                  <textarea
                    className="field min-h-20"
                    maxLength={2000}
                    value={drafts[i.id] ?? ''}
                    onChange={(e) => setDrafts({ ...drafts, [i.id]: e.target.value })}
                    placeholder="For example: when it was cooked, how it was stored and packed."
                  />
                </label>
                <button type="button" className="btn-primary" disabled={!drafts[i.id]?.trim()} onClick={() => send(i.id)}>
                  Send
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
