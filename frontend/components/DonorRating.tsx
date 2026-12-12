'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Stars } from './Stars';
import { FormAlert } from './FormAlert';
import { apiRequest } from '@/services/api';
import { MIN_REVIEWS_FOR_ESTABLISHED_RATING, RECEIVER_TYPE_PUBLIC, REVIEW_CRITERIA, RatingSummary, ratingNote } from '@/lib/reviews';

/** Overall rating with the seven criteria and how the number is worked out. */
export function RatingSummaryCard({ rating }: { rating?: RatingSummary | null }) {
  const avg = rating?.average == null ? null : Number(rating.average);
  return (
    <section className="card p-6 space-y-4" aria-labelledby="rating-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="rating-heading" className="text-xl font-bold">Receiver ratings</h2>
          <p className="text-sm text-provecho-muted">{ratingNote(rating)}</p>
        </div>
        {avg != null && (
          <div className="flex items-center gap-3">
            <span className="text-4xl font-extrabold">{avg.toFixed(1)}</span>
            <Stars value={avg} size="w-5 h-5" />
          </div>
        )}
      </div>
      {rating?.criteria && (
        <dl className="grid grid-cols-1 gap-y-2 max-w-xl">
          {REVIEW_CRITERIA.map((c) => {
            const v = Number(rating.criteria![c.key]);
            return (
              <div key={c.key} className="flex items-center gap-3">
                <dt className="w-44 shrink-0 text-sm">{c.label}</dt>
                <dd className="flex-1 flex items-center gap-2">
                  <span className="flex-1 h-2 rounded-full bg-provecho-tint overflow-hidden" aria-hidden="true">
                    <span className="block h-full bg-amber-400" style={{ width: `${(v / 5) * 100}%` }} />
                  </span>
                  <span className="text-sm font-semibold w-8 text-right">{v.toFixed(1)}</span>
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      <details className="text-sm text-provecho-muted">
        <summary className="cursor-pointer font-semibold text-provecho-text">How ratings work</summary>
        <ul className="list-disc pl-5 mt-2 space-y-1">
          <li>Only a verified receiver who actually collected the food can review it, once, within 30 days.</li>
          <li>Each review scores seven things from 1 to 5. The review&apos;s overall score is their plain average.</li>
          <li>The donor&apos;s rating is the average of all their review scores. Nothing is weighted or hidden.</li>
          <li>With fewer than {MIN_REVIEWS_FOR_ESTABLISHED_RATING} reviews the donor is marked &quot;New&quot;, because a few reviews say little.</li>
          <li>Donors can dispute a review. It keeps counting until the Provecho team decides; reviews the team upholds a dispute on are removed.</li>
        </ul>
      </details>
    </section>
  );
}

/**
 * Review list. Public mode (profileId) shows published reviews; own mode lists the
 * donor's reviews with their status and a dispute button.
 */
export function ReviewList({ profileId, own = false }: { profileId?: string; own?: boolean }) {
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [disputing, setDisputing] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const url = own ? '/reviews/mine' : `/donors/${profileId}/reviews`;
  const load = useCallback(
    async (p: number) => {
      setLoading(true);
      try {
        const res = await apiRequest<any>(`${url}?page=${p}`);
        setItems((prev) => (p === 1 ? res.items : [...prev, ...res.items]));
        setTotal(res.total);
        setPage(p);
      } catch {
        setError('Could not load reviews.');
      } finally {
        setLoading(false);
      }
    },
    [url],
  );

  useEffect(() => {
    load(1);
  }, [load]);

  const sendDispute = async (id: string) => {
    setMsg(null);
    try {
      await apiRequest(`/reviews/${id}/dispute`, { method: 'POST', body: JSON.stringify({ reason: reason.trim() }) });
      setDisputing(null);
      setReason('');
      setMsg({ tone: 'success', text: 'Sent. The Provecho team will check the review and tell you what they decide.' });
      load(1);
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not send the dispute.' });
    }
  };

  return (
    <section className="card p-6 space-y-4" aria-labelledby={own ? 'own-reviews' : 'public-reviews'}>
      <h2 id={own ? 'own-reviews' : 'public-reviews'} className="text-xl font-bold">
        {own ? 'Reviews of your donations' : 'Reviews'} {total > 0 && <span className="text-provecho-muted font-normal">({total})</span>}
      </h2>
      {error && <FormAlert tone="error">{error}</FormAlert>}
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      {!loading && items.length === 0 && !error && (
        <p className="text-sm text-provecho-muted">
          {own ? 'No reviews yet. Receivers can rate a donation after they collect it.' : 'No reviews yet.'}
        </p>
      )}
      <ul className="divide-y divide-provecho-border">
        {items.map((r) => (
          <li key={r.id} className="py-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Stars value={Number(r.overall)} />
                <strong>{Number(r.overall).toFixed(1)}</strong>
                <span className="text-sm text-provecho-muted">
                  {RECEIVER_TYPE_PUBLIC[r.receiver_type] ?? 'Receiver'} • {r.listing_title}
                </span>
              </span>
              <span className="text-xs text-provecho-muted">{new Date(r.created_at).toLocaleDateString('en-IN')}</span>
            </div>
            {r.comment && <p className="text-sm">{r.comment}</p>}
            <p className="text-xs text-provecho-muted">
              {REVIEW_CRITERIA.map((c) => `${c.label} ${r[c.key]}`).join(' • ')}
            </p>
            {r.status === 'disputed' && (
              <p className="text-xs font-semibold text-amber-800">Disputed by the donor: being checked by Provecho</p>
            )}
            {own && r.status === 'hidden' && (
              <p className="text-xs font-semibold text-provecho-muted">
                Hidden by Provecho and not counted{r.moderation_note ? `: ${r.moderation_note}` : ''}
              </p>
            )}
            {own && r.dispute?.status === 'rejected' && (
              <p className="text-xs text-provecho-muted">
                You disputed this review; Provecho kept it{r.dispute.resolution_note ? `: ${r.dispute.resolution_note}` : ''}.
              </p>
            )}
            {own && r.status === 'published' && r.dispute?.status !== 'rejected' &&
              (disputing === r.id ? (
                <div className="space-y-2">
                  <label htmlFor={`dispute-${r.id}`} className="text-sm font-semibold">
                    Why is this review wrong or unfair?
                  </label>
                  <textarea
                    id={`dispute-${r.id}`}
                    className="field min-h-20"
                    maxLength={1000}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <button type="button" className="btn-primary !py-2 text-sm" disabled={reason.trim().length < 10} onClick={() => sendDispute(r.id)}>
                      Send to Provecho
                    </button>
                    <button type="button" className="btn-secondary !py-2 text-sm" onClick={() => setDisputing(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" className="text-sm font-semibold text-provecho-primary underline underline-offset-4" onClick={() => setDisputing(r.id)}>
                  Dispute this review
                </button>
              ))}
          </li>
        ))}
      </ul>
      {loading && <Loader2 className="w-6 h-6 animate-spin text-provecho-primary mx-auto" aria-label="Loading reviews" />}
      {!loading && items.length < total && (
        <button type="button" className="btn-secondary" onClick={() => load(page + 1)}>
          Show more reviews
        </button>
      )}
    </section>
  );
}
