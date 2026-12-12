'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FormAlert } from '@/components/FormAlert';
import { TwoStepSetup } from '@/components/account/TwoStepSetup';
import { apiRequest } from '@/services/api';
import { supabase } from '@/services/supabase';

const CONFIRMATION = 'DELETE MY ACCOUNT';

const CONSENT_LABEL: Record<string, string> = {
  'terms_privacy:accepted': 'Agreed to the Terms of Use and Privacy Policy',
  'terms_privacy:withdrawn': 'Withdrew agreement to the Terms and Privacy Policy',
  'device_storage:essential': 'Privacy choices: essential storage only',
  'device_storage:all': 'Privacy choices: also keep campaign tags',
};

const fmt = (d: string) =>
  new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function AccountPage() {
  const [me, setMe] = useState<any>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [consents, setConsents] = useState<any[]>([]);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [blockers, setBlockers] = useState<string[] | null>(null);
  const [confirm, setConfirm] = useState('');
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest('/auth/me');
        if (res.needsOnboarding) {
          setSignedOut(true);
          return;
        }
        setMe(res);
        setConsents(await apiRequest<any[]>('/users/me/consents'));
      } catch {
        setSignedOut(true);
      }
    })();
  }, []);

  const download = async () => {
    setBusy('export');
    setMsg(null);
    try {
      const data = await apiRequest('/users/me/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `provecho-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMsg({ tone: 'success', text: 'Your data was downloaded as a JSON file.' });
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not prepare your data.' });
    } finally {
      setBusy(null);
    }
  };

  const checkDeletion = async () => {
    setBusy('check');
    try {
      setBlockers((await apiRequest<{ blockers: string[] }>('/users/me/deletion-check')).blockers);
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not check your account.' });
    } finally {
      setBusy(null);
    }
  };

  const remove = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('delete');
    setMsg(null);
    try {
      await apiRequest('/users/me', { method: 'DELETE', body: JSON.stringify({ confirmation: confirm }) });
      await supabase?.auth.signOut().catch(() => undefined);
      setDeleted(true);
    } catch (err: any) {
      setMsg({ tone: 'error', text: err?.message || 'Could not delete your account.' });
    } finally {
      setBusy(null);
    }
  };

  const user = me?.user;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="text-3xl font-semibold text-provecho-text">Your account and data</h1>
          <p className="text-sm text-provecho-muted mt-1">
            See what you agreed to, download everything Provecho holds about you, or delete your account. See the{' '}
            <Link href="/privacy" className="underline underline-offset-2 text-provecho-primary font-semibold">Privacy Policy</Link>{' '}
            for how long we keep things.
          </p>
        </div>

        {deleted && (
          <FormAlert tone="success" title="Your account has been deleted">
            Your name, email and addresses are gone and you have been signed out. Food-safety reports and review scores
            stay, without your name. <Link href="/" className="underline">Back to the home page</Link>
          </FormAlert>
        )}

        {signedOut && !deleted && (
          <FormAlert tone="info">
            <Link href="/login" className="underline font-semibold">Sign in</Link> to see your account.
          </FormAlert>
        )}

        {msg && <FormAlert tone={msg.tone}>{msg.text}</FormAlert>}

        {user && !deleted && (
          <>
            <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-2">
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <UserRound className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> {user.fullName}
              </h2>
              <p className="text-sm text-provecho-muted">
                {user.email} · signed up as a {user.role}
                {me.organization ? ` for ${me.organization.name}` : ''}
              </p>
            </section>

            <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-3">
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> What you agreed to
              </h2>
              {consents.length === 0 ? (
                <p className="text-sm text-provecho-muted">
                  Nothing recorded yet. Accounts made before 12 December 2026 agreed on the sign-up screen, before we kept
                  a record on our server.
                </p>
              ) : (
                <ul className="divide-y divide-emerald-50 text-sm">
                  {consents.map((c) => (
                    <li key={c.id} className="py-2 flex flex-wrap justify-between gap-2">
                      <span>{CONSENT_LABEL[`${c.consent_type}:${c.choice}`] ?? `${c.consent_type}: ${c.choice}`}</span>
                      <span className="text-provecho-muted">
                        version {c.document_version} · {fmt(c.created_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-3">
              <h2 className="text-xl font-semibold flex items-center gap-2">
                <Download className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> Download your data
              </h2>
              <p className="text-sm text-provecho-muted">
                One file with your profile, organisation, donations, requests, deliveries, reviews, reports, notifications
                and consent history.
              </p>
              <button type="button" className="btn-secondary" disabled={busy === 'export'} onClick={download}>
                {busy === 'export' ? 'Preparing…' : 'Download my data'}
              </button>
            </section>

            {user.role === 'admin' && <TwoStepSetup />}

            <section className="bg-white rounded-3xl border border-red-100 p-6 space-y-3">
              <h2 className="text-xl font-semibold flex items-center gap-2 text-red-800">
                <Trash2 className="w-5 h-5" aria-hidden="true" /> Delete your account
              </h2>
              <ul className="list-disc pl-5 text-sm text-provecho-muted space-y-1">
                <li>Your open requests are cancelled, your open donations are closed and any delivery you took goes back to other volunteers.</li>
                <li>Your name, email, phone hint, addresses and notifications are removed, and you can no longer sign in with this account.</li>
                <li>Food-safety reports, review scores and delivery records stay, shown as "Deleted user", because other people rely on them.</li>
                <li>This can't be undone. You can sign up again with the same email as a new account.</li>
              </ul>
              {blockers === null ? (
                <button type="button" className="btn-secondary" disabled={busy === 'check'} onClick={checkDeletion}>
                  I want to delete my account
                </button>
              ) : blockers.length > 0 ? (
                <FormAlert tone="error" title="Not yet">
                  <ul className="list-disc pl-4">
                    {blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </FormAlert>
              ) : (
                <form onSubmit={remove} className="space-y-2">
                  <label className="block text-sm space-y-1">
                    <span className="font-semibold">Type {CONFIRMATION} to confirm</span>
                    <input className="field" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
                  </label>
                  <button
                    type="submit"
                    className="btn-primary !bg-red-700 hover:!bg-red-800"
                    disabled={busy === 'delete' || confirm.trim().toUpperCase() !== CONFIRMATION}
                  >
                    {busy === 'delete' ? 'Deleting…' : 'Delete my account for good'}
                  </button>
                </form>
              )}
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
