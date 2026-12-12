'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { FormAlert } from '@/components/FormAlert';
import { listTotpFactors, verifyCode } from '@/lib/twoStep';

/** Asks an admin for the code from their authenticator app before admin tools load. */
export function TwoStepCode({ enrolled, onDone }: { enrolled: boolean; onDone: () => void }) {
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listTotpFactors()
      .then((f) => setFactorId(f.find((x) => x.status === 'verified')?.id ?? null))
      .catch(() => setFactorId(null));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!factorId) return;
    setBusy(true);
    setError(null);
    try {
      await verifyCode(factorId, code.trim());
      onDone();
    } catch (err: any) {
      setError(err?.message || 'Could not check that code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="max-w-md mx-auto bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
      <h2 className="text-xl font-semibold flex items-center gap-2">
        <KeyRound className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> Two-step sign-in
      </h2>
      {enrolled ? (
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-provecho-muted">
            Admin tools can see addresses and suspend people, so they need the 6-digit code from your authenticator app.
          </p>
          <label className="block space-y-1 text-sm">
            <span className="font-semibold">Code from your app</span>
            <input
              className="field tracking-[0.4em] text-lg"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              autoFocus
            />
          </label>
          {error && <FormAlert tone="error">{error}</FormAlert>}
          <button type="submit" className="btn-primary w-full" disabled={busy || code.length !== 6 || !factorId}>
            {busy ? 'Checking…' : 'Continue'}
          </button>
        </form>
      ) : (
        <div className="space-y-3 text-sm">
          <p className="text-provecho-muted">
            Admin tools now need two-step sign-in. Set up an authenticator app (for example Google Authenticator or
            Microsoft Authenticator) on your Account page, then come back.
          </p>
          <Link href="/dashboard/account#two-step" className="btn-primary inline-flex">Set up two-step sign-in</Link>
        </div>
      )}
    </section>
  );
}
