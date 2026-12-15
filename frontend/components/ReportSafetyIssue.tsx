'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Loader2, ShieldAlert } from 'lucide-react';
import { Modal } from './Modal';
import { FormAlert } from './FormAlert';
import { apiRequest, loginHref } from '@/services/api';
import { supabase } from '@/services/supabase';

const CATEGORIES: Array<{ value: string; label: string }> = [
  { value: 'spoiled', label: 'Food seems spoiled' },
  { value: 'smell_or_appearance', label: 'Unusual smell or appearance' },
  { value: 'damaged_packaging', label: 'Damaged or contaminated packaging' },
  { value: 'suspected_illness', label: 'Someone may have become ill' },
  { value: 'unsafe_storage_or_transport', label: 'Unsafe storage or transport' },
  { value: 'incorrect_information', label: 'Wrong food information (e.g. allergens)' },
  { value: 'other', label: 'Other food safety concern' },
];

type YesNo = 'yes' | 'no' | 'unknown';

interface Result {
  reference: string;
  autoSuspended: boolean;
  addedToExisting: boolean;
}

/**
 * "Report food safety issue": a button and a short form. Only the issue type and
 * a description are required, so an urgent report is quick. No photos or
 * medical details are asked for.
 */
export function ReportSafetyIssue({
  listingId,
  listingTitle,
  className = '',
  defaultOpen = false,
}: {
  listingId: string;
  listingTitle: string;
  className?: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [consumed, setConsumed] = useState<YesNo>('unknown');
  const [unwell, setUnwell] = useState<YesNo>('unknown');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  React.useEffect(() => {
    if (!open || signedIn !== null) return;
    if (!supabase) {
      setSignedIn(false);
      return;
    }
    supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
  }, [open, signedIn]);

  const close = () => {
    setOpen(false);
    setError(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!category) {
      setError('Choose what the problem is.');
      document.getElementById('incident-category')?.focus();
      return;
    }
    if (description.trim().length < 5) {
      setError('Describe what happened in a few words.');
      document.getElementById('incident-description')?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<Result>('/incidents', {
        method: 'POST',
        body: JSON.stringify({
          listingId,
          category,
          description: description.trim(),
          foodConsumed: consumed,
          someoneUnwell: unwell,
        }),
      });
      setResult(res);
    } catch (err: any) {
      setError(err?.message || 'The report could not be sent. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const yesNo = (name: string, value: YesNo, set: (v: YesNo) => void, legend: string) => (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {(['yes', 'no', 'unknown'] as const).map((v) => (
          <label
            key={v}
            className={`touch-target inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-sm cursor-pointer ${
              value === v ? 'border-provecho-primary bg-provecho-light font-semibold' : 'border-emerald-100'
            }`}
          >
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => set(v)} className="sr-only" />
            {v === 'yes' ? 'Yes' : v === 'no' ? 'No' : "Don't know"}
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 hover:underline underline-offset-4 touch-target ${className}`}
      >
        <ShieldAlert className="w-4 h-4" aria-hidden="true" />
        Report food safety issue
      </button>

      <Modal open={open} onClose={close} labelledBy="incident-title" className="max-w-lg">
        <div className="p-6 sm:p-7 space-y-4 max-h-[85vh] overflow-y-auto">
          <h2 id="incident-title" className="text-xl font-semibold flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600" aria-hidden="true" />
            Report a food safety issue
          </h2>
          <p className="text-sm text-provecho-muted">About: <strong>{listingTitle}</strong></p>

          <FormAlert tone="info">
            If someone is seriously unwell, call <strong>112</strong> or go to the nearest hospital first. Provecho
            can&apos;t give medical advice.
          </FormAlert>

          {result ? (
            <div className="space-y-3">
              <FormAlert tone="success" title={`Report ${result.reference} received`}>
                {result.addedToExisting
                  ? 'We added this to the report you already sent about this food.'
                  : result.autoSuspended
                    ? 'We have paused this food so no one else can request or collect it, and we are alerting the people who received it. Our team will review your report.'
                    : 'Our team will review your report. If they find a risk, they will pause this food and alert the people who received it.'}
              </FormAlert>
              {unwell === 'yes' && (
                <FormAlert tone="error" title="Please get medical help">
                  If anyone who ate this food feels unwell, please see a doctor promptly.
                </FormAlert>
              )}
              <p className="text-sm">
                Please don&apos;t eat or hand out any more of this food. You can follow your report in your{' '}
                <Link href="/notifications" className="font-semibold underline underline-offset-4">notifications</Link>.
              </p>
              <button type="button" className="btn-primary w-full" onClick={close}>Done</button>
            </div>
          ) : signedIn === false ? (
            <div className="space-y-3">
              <p className="text-sm">
                Please sign in to send a report, so our team can follow up with you. It takes a minute with an email code.
              </p>
              <Link href={loginHref()} className="btn-primary w-full">Sign in to report</Link>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-4">
              {error && <FormAlert tone="error">{error}</FormAlert>}
              <div className="space-y-1.5">
                <label htmlFor="incident-category" className="text-sm font-semibold">What is the problem?</label>
                <select
                  id="incident-category"
                  className="field touch-target"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-invalid={error?.startsWith('Choose') ? true : undefined}
                  required
                >
                  <option value="">Choose one</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="incident-description" className="text-sm font-semibold">What happened?</label>
                <textarea
                  id="incident-description"
                  className="field min-h-28"
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="For example: the dal smelled sour when we opened the container at 2 pm."
                  aria-invalid={error?.startsWith('Describe') ? true : undefined}
                  required
                />
                <p className="text-xs text-provecho-muted">Please don&apos;t include anyone&apos;s name, phone number or medical details.</p>
              </div>
              {yesNo('consumed', consumed, setConsumed, 'Has anyone eaten this food?')}
              {yesNo('unwell', unwell, setUnwell, 'Has anyone said they feel unwell?')}
              <button type="submit" className="btn-primary w-full" disabled={submitting || signedIn === null}>
                {submitting && <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />}
                {submitting ? 'Sending report…' : 'Send report'}
              </button>
            </form>
          )}
        </div>
      </Modal>
    </>
  );
}
