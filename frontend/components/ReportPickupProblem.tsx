'use client';

import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { FormAlert } from './FormAlert';
import { apiRequest } from '@/services/api';
import { useApp } from './AppContext';
import { tr } from '@/services/i18n-labels';

/**
 * "Report a problem" for a pickup (wrong code, no-show, damaged food, change
 * of plans). Puts the pickup on hold until the Provecho team resolves it.
 * Food that may make people ill goes through the food safety report instead.
 */
export function ReportPickupProblem({ pickupId, onDone }: { pickupId: string; onDone?: () => void }) {
  const { lang } = useApp();
  const T = (s: string) => tr(lang, s);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const titleId = `problem-title-${pickupId}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 5) {
      setError(T('Tell us a little about what went wrong (at least 5 characters).'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiRequest(`/pickups/${pickupId}/problem`, { method: 'POST', body: JSON.stringify({ reason: reason.trim() }) });
      setOpen(false);
      setReason('');
      onDone?.();
    } catch (err: any) {
      setError(err?.message || T('Could not send that. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-800 hover:underline underline-offset-4 touch-target"
      >
        <AlertTriangle className="w-4 h-4" aria-hidden="true" /> {T('Report a problem with this pickup')}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} labelledBy={titleId} className="max-w-lg p-6 sm:p-8 max-h-[90vh] overflow-y-auto">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <h2 id={titleId} className="text-2xl font-bold">{T('Report a problem')}</h2>
            <p className="text-sm text-provecho-muted mt-1">
              {T('The pickup is put on hold and the Provecho team will contact everyone involved. If the food might make someone ill, use "Report a food safety issue" instead.')}
            </p>
          </div>
          <label className="block space-y-1">
            <span className="font-semibold text-sm">{T('What happened?')}</span>
            <textarea
              className="field min-h-28"
              maxLength={1000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={T("For example: the volunteer didn't arrive, the code doesn't work, or we can't take the food any more.")}
            />
          </label>
          {error && <FormAlert tone="error">{error}</FormAlert>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>{T('Cancel')}</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? T('Sending…') : T('Send report')}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}

/** Big, readable one-time code for the donor or receiver to show the volunteer. */
export function HandoverCode({ code, label, hint }: { code: string; label: string; hint: string }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-provecho-primary bg-provecho-light px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="font-semibold text-provecho-primaryDark">{label}</p>
        <p className="text-xs text-provecho-muted">{hint}</p>
      </div>
      <p className="font-mono text-3xl font-extrabold tracking-[0.3em] text-provecho-text" aria-label={`${label}: ${code.split('').join(' ')}`}>
        {code}
      </p>
    </div>
  );
}
