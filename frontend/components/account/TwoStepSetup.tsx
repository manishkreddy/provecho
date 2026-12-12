'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { FormAlert } from '@/components/FormAlert';
import { currentLevel, listTotpFactors, removeFactor, startEnrolment, TotpFactor, verifyCode } from '@/lib/twoStep';

/** Add or remove an authenticator app. Shown to admins (and works for anyone). */
export function TwoStepSetup() {
  const [factors, setFactors] = useState<TotpFactor[] | null>(null);
  const [level, setLevel] = useState<string | null>(null);
  const [pending, setPending] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setFactors((await listTotpFactors()).filter((f) => f.status === 'verified'));
      setLevel((await currentLevel()).current);
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not load your sign-in settings.' });
      setFactors([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const start = async () => {
    setBusy(true);
    setMsg(null);
    try {
      setPending(await startEnrolment('Provecho authenticator'));
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not start setting up.' });
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending) return;
    setBusy(true);
    setMsg(null);
    try {
      await verifyCode(pending.factorId, code.trim());
      setPending(null);
      setCode('');
      setMsg({ tone: 'success', text: 'Two-step sign-in is on. You will be asked for a code before using admin tools.' });
      await load();
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'That code did not work.' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (f: TotpFactor) => {
    setBusy(true);
    setMsg(null);
    try {
      await removeFactor(f.id);
      setMsg({ tone: 'success', text: 'Authenticator app removed.' });
      await load();
    } catch (err: any) {
      setMsg({
        tone: 'error',
        text:
          level !== 'aal2'
            ? 'Enter a code from the app first (open Admin), then you can remove it.'
            : err?.message || 'Could not remove it.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="two-step" className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-4">
      <h2 className="text-xl font-semibold flex items-center gap-2">
        <KeyRound className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> Two-step sign-in
      </h2>
      <p className="text-sm text-provecho-muted">
        Besides the email code, ask for a 6-digit code from an authenticator app on your phone. Admin tools need this
        once it is set up.
      </p>
      {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}
      {factors === null && <p className="text-sm text-provecho-muted">Loading…</p>}
      {factors && factors.length > 0 && (
        <ul className="space-y-2">
          {factors.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-100 p-3 text-sm">
              <span>
                <strong>Authenticator app</strong> added {new Date(f.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </span>
              <button type="button" className="btn-secondary !py-2" disabled={busy} onClick={() => remove(f)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {factors && factors.length === 0 && !pending && (
        <button type="button" className="btn-primary" disabled={busy} onClick={start}>
          Set up an authenticator app
        </button>
      )}
      {pending && (
        <form onSubmit={confirm} className="grid gap-4 sm:grid-cols-[auto_1fr] items-start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pending.qr} alt="QR code to scan with your authenticator app" width={176} height={176} className="rounded-xl border border-emerald-100 bg-white p-2" />
          <div className="space-y-3 text-sm">
            <ol className="list-decimal pl-5 space-y-1">
              <li>Open your authenticator app and add an account.</li>
              <li>Scan the QR code, or type this key: <code className="break-all font-mono text-xs bg-provecho-light px-1.5 py-0.5 rounded">{pending.secret}</code></li>
              <li>Type the 6-digit code it shows.</li>
            </ol>
            <input
              className="field tracking-[0.4em] text-lg max-w-[12rem]"
              aria-label="6-digit code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
            <div className="flex gap-2">
              <button type="submit" className="btn-primary !py-2" disabled={busy || code.length !== 6}>Turn on</button>
              <button type="button" className="btn-secondary !py-2" disabled={busy} onClick={() => setPending(null)}>Cancel</button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
