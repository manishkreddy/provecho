'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal } from './Modal';
import { FormAlert } from './FormAlert';
import { StarInput } from './Stars';
import { apiRequest } from '@/services/api';
import { REVIEW_CRITERIA } from '@/lib/reviews';
import { useApp } from './AppContext';
import { tr, trf } from '@/services/i18n-labels';

/** Receiver rates a donation they collected: seven 1-5 scores and an optional comment. */
export function ReviewDonation({ claim, onClose, onSaved }: { claim: any | null; onClose: () => void; onSaved: () => void }) {
  const { lang } = useApp();
  const T = (s: string) => tr(lang, s);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setScores({});
    setComment('');
    setError(null);
  }, [claim?.id]);

  const done = REVIEW_CRITERIA.every((c) => scores[c.dto] >= 1);
  const overall = done ? REVIEW_CRITERIA.reduce((a, c) => a + scores[c.dto], 0) / REVIEW_CRITERIA.length : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!done) {
      setError(T('Please give a score for all seven questions.'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/reviews', {
        method: 'POST',
        body: JSON.stringify({ claimId: claim.id, ...scores, comment: comment.trim() || undefined }),
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || T('Could not save your review. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={Boolean(claim)} onClose={onClose} labelledBy="review-title" className="max-w-xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto">
      <form onSubmit={submit} className="space-y-5">
        <div>
          <h2 id="review-title" className="text-2xl font-bold">{T('Rate this donation')}</h2>
          <p className="text-sm text-provecho-muted mt-1">
            {trf(lang, "{title}. Your organisation's name is not shown with the review; only its type (for example \"Shelter\").", { title: claim?.listing_title ?? '' })}
          </p>
        </div>
        <div className="space-y-3 divide-y divide-provecho-border">
          {REVIEW_CRITERIA.map((c) => (
            <div key={c.key} className="pt-3 first:pt-0">
              <StarInput
                name={c.key}
                label={T(c.label)}
                hint={T(c.hint)}
                value={scores[c.dto] ?? 0}
                onChange={(v) => setScores((s) => ({ ...s, [c.dto]: v }))}
              />
            </div>
          ))}
        </div>
        <label className="block space-y-1">
          <span className="font-semibold text-sm">{T('Comment (optional)')}</span>
          <textarea
            className="field min-h-24"
            maxLength={1000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={T('What went well, or what could be better?')}
          />
          <span className="text-xs text-provecho-muted">
            {T('Please don\'t include phone numbers or names. Food made someone ill? Use "Report a food safety issue" instead, so we can act fast.')}
          </span>
        </label>
        <p className="text-sm" aria-live="polite">
          {trf(lang, 'Overall: {n} out of 5 (the average of the seven scores)', { n: overall == null ? '–' : overall.toFixed(2) })}
        </p>
        {error && <FormAlert tone="error">{error}</FormAlert>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>{T('Cancel')}</button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />} {T('Submit review')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
