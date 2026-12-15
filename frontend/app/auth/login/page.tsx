'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Mail, UserCheck, AlertCircle, ArrowRight, ShieldCheck, Loader2 } from 'lucide-react';
import { FormAlert } from '@/components/FormAlert';
import { OtpInput } from '@/components/OtpInput';
import { BrandMark } from '@/components/BrandMark';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { apiRequest } from '@/services/api';
import { LEGAL_VERSION } from '@/lib/legal';

/** The ?next= page to return to after sign-in, only if it is a path on this site. */
function safeNextPath(): string | null {
  if (typeof window === 'undefined') return null;
  const next = new URLSearchParams(window.location.search).get('next');
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return null;
  if (next.startsWith('/login') || next.startsWith('/auth/login')) return null;
  return next;
}

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<'email' | 'otp' | 'onboarding'>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'donor' | 'receiver' | 'volunteer'>('donor');
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState(false);

  // After a successful sign-in (by code or by the emailed link), send the user
  // to onboarding or to their dashboard.
  const finishSignIn = async () => {
    const me = await apiRequest<{ needsOnboarding: boolean; user?: { role: string } }>('/auth/me');
    if (me.needsOnboarding) {
      setStep('onboarding');
    } else {
      router.push(safeNextPath() || `/dashboard/${me.user?.role || 'donor'}`);
    }
  };

  // Supabase's default email only contains a sign-in link (the 6-digit code
  // needs a custom template, which needs custom SMTP). When the user clicks
  // that link they land back here, and supabase-js reads the session from the
  // URL. Pick it up and continue the sign-in.
  useEffect(() => {
    if (!supabase) return;
    let handled = false;
    const continueFromLink = async () => {
      if (handled) return;
      handled = true;
      setLoading(true);
      setError(null);
      try {
        await finishSignIn();
      } catch (err: any) {
        setError(err.message || 'Signed in, but could not load your profile. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    const fromLink = typeof window !== 'undefined' && /access_token=|[?&]code=/.test(window.location.href);
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session && fromLink) continueFromLink();
    });
    if (fromLink) {
      supabase.auth.getSession().then(({ data }) => {
        if (data.session) continueFromLink();
      });
    }
    return () => sub.subscription.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setEmailError(email.trim() ? 'That does not look like an email address. Check for typos, e.g. name@example.com.' : 'Enter your email address.');
      document.getElementById('email')?.focus();
      return;
    }
    setEmailError(null);
    if (!supabase) {
      setError('Supabase Auth is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');
      return;
    }
    setLoading(true);
    try {
      const { error: authErr } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: true,
          // Keep ?next= so the emailed link also returns to the page the user came from.
          emailRedirectTo: `${window.location.origin}/auth/login${safeNextPath() ? `?next=${encodeURIComponent(safeNextPath()!)}` : ''}`,
        },
      });
      if (authErr) throw authErr;
      setStep('otp');
      setOtp('');
      setCountdown(60);
      setInfo('Check your email. Click the sign-in link, or enter the 6-digit code if your email shows one.');
    } catch (err: any) {
      setError(err.message || 'Could not send verification code. Please check your email.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!supabase) return;
    const code = otp.replace(/\s/g, '');
    if (code.length !== 6) {
      setError('Please enter all 6 digits of the code from your email.');
      return;
    }
    setLoading(true);
    try {
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code,
        type: 'email',
      });
      if (verifyErr) throw verifyErr;
      await finishSignIn();
    } catch (err: any) {
      setError(err.message || 'Invalid or expired code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!agreed) {
      setAgreeError(true);
      document.getElementById('agree')?.focus();
      return;
    }
    setLoading(true);
    try {
      await apiRequest('/auth/sync', {
        method: 'POST',
        body: JSON.stringify({ fullName, role, acceptedTermsVersion: LEGAL_VERSION }),
      });
      router.push(safeNextPath() || `/dashboard/${role}`);
    } catch (err: any) {
      setError(err.message || 'Could not save your profile.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 flex items-center justify-center px-4 py-14">
        <div className="w-full max-w-md card shadow-[0_30px_60px_rgba(28,36,31,0.08)] p-6 sm:p-9 space-y-6">
          <div className="text-center space-y-3">
            <span className="inline-flex"><BrandMark size={44} /></span>
            <h1 className="text-[2rem] text-provecho-text">
              {step === 'email' && 'Sign in to Provecho'}
              {step === 'otp' && 'Enter Email Verification Code'}
              {step === 'onboarding' && 'Complete Your Profile'}
            </h1>
            <p className="text-sm text-provecho-muted">
              {step === 'email' && 'No password needed. We will send a one-time code to your email.'}
              {step === 'otp' && `Check ${email}. Click the sign-in link in the email, or type the 6-digit code here.`}
              {step === 'onboarding' && 'Tell us how you would like to use Provecho.'}
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div
              role="status"
              className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Setup Notice: Configure <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
                <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in <code>frontend/.env.local</code> to enable live Email OTP login.
              </span>
            </div>
          )}

          {error && <FormAlert tone="error">{error}</FormAlert>}

          {info && !error && <FormAlert tone="success">{info}</FormAlert>}

          {step === 'email' && (
            <form onSubmit={handleSendOtp} className="space-y-4" noValidate>
              <div>
                <label htmlFor="email" className="block text-sm font-semibold mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-5 h-5 text-provecho-muted absolute left-3.5 top-3.5" aria-hidden="true" />
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) setEmailError(null);
                    }}
                    placeholder="you@example.com"
                    autoComplete="email"
                    inputMode="email"
                    aria-invalid={emailError ? true : undefined}
                    aria-describedby={emailError ? 'email-error' : undefined}
                    className="field !pl-11"
                  />
                </div>
                {emailError && (
                  <p id="email-error" className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-red-700">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {emailError}
                  </p>
                )}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full"
              >
                <span>{loading ? 'Sending Code...' : 'Send Verification Code'}</span>
                {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <ArrowRight className="w-4 h-4" aria-hidden="true" />}
              </button>
              <p className="text-xs text-provecho-muted leading-relaxed">
                We use your email only to send your sign-in code and to identify your account. See our{' '}
                <Link href="/privacy" className="font-semibold text-provecho-primary underline underline-offset-2">
                  Privacy Policy
                </Link>
                .
              </p>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="space-y-3">
                <p id="otp-label" className="text-sm font-semibold">
                  6-digit code
                </p>
                <OtpInput autoFocus value={otp} onChange={setOtp} labelledBy="otp-label" disabled={loading} invalid={Boolean(error)} />
                <p className="flex items-center gap-1.5 text-xs text-provecho-muted">
                  <ShieldCheck className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
                  We never show your code on screen. It only arrives in your inbox.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                {loading ? 'Verifying...' : 'Verify & Continue'}
              </button>

              <div className="flex items-center justify-between text-sm text-provecho-muted">
                <button
                  type="button"
                  onClick={() => setStep('email')}
                  className="min-h-[3rem] px-1 underline hover:text-provecho-text"
                >
                  Change email
                </button>
                <button
                  type="button"
                  disabled={countdown > 0}
                  onClick={handleSendOtp}
                  className="min-h-[3rem] px-1 font-semibold text-provecho-primary disabled:text-provecho-muted"
                >
                  {countdown > 0 ? `Resend code in ${countdown}s` : 'Resend code'}
                </button>
              </div>
            </form>
          )}

          {step === 'onboarding' && (
            <form onSubmit={handleCompleteOnboarding} className="space-y-4">
              <div>
                <label htmlFor="fullName" className="block text-sm font-semibold mb-1.5">
                  Your Name or Organization Name
                </label>
                <input
                  id="fullName"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Green Leaf Kitchen"
                  className="field"
                />
              </div>

              <fieldset className="space-y-2">
                <legend className="text-sm font-semibold mb-1">I am joining Provecho as a:</legend>
                {[
                  { value: 'donor', title: 'Food Donor', desc: 'Share surplus meals or groceries' },
                  { value: 'receiver', title: 'Food Receiver (NGO / Shelter)', desc: 'Request food for your community' },
                  { value: 'volunteer', title: 'Volunteer', desc: 'Help deliver food safely' },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer touch-target ${
                      role === opt.value
                        ? 'border-provecho-primary bg-provecho-light/60'
                        : 'border-emerald-100 hover:bg-provecho-bg'
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value={opt.value}
                      checked={role === opt.value}
                      onChange={() => setRole(opt.value as any)}
                      className="mt-1"
                    />
                    <div>
                      <p className="font-semibold text-sm">{opt.title}</p>
                      <p className="text-xs text-provecho-muted">{opt.desc}</p>
                    </div>
                  </label>
                ))}
              </fieldset>

              <div>
                <label className="flex items-start gap-3 text-sm leading-relaxed cursor-pointer">
                  <input
                    id="agree"
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => {
                      setAgreed(e.target.checked);
                      if (e.target.checked) setAgreeError(false);
                    }}
                    aria-invalid={agreeError ? true : undefined}
                    aria-describedby={agreeError ? 'agree-error' : undefined}
                    className="mt-0.5 w-5 h-5 accent-[#176B45] shrink-0"
                  />
                  <span>
                    I am 18 or older. I agree to the{' '}
                    <Link href="/terms" target="_blank" rel="noopener" className="font-semibold text-provecho-primary underline underline-offset-2">
                      Terms of Use
                      <span className="sr-only"> (opens in a new tab)</span>
                    </Link>{' '}
                    and consent to Provecho using my email, name and role to run my account, as the{' '}
                    <Link href="/privacy" target="_blank" rel="noopener" className="font-semibold text-provecho-primary underline underline-offset-2">
                      Privacy Policy
                      <span className="sr-only"> (opens in a new tab)</span>
                    </Link>{' '}
                    explains. I can withdraw this consent at any time.
                  </span>
                </label>
                {agreeError && (
                  <p id="agree-error" className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-red-700">
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Please tick the box to agree before you continue.
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> : <UserCheck className="w-5 h-5" aria-hidden="true" />}
                <span>{loading ? 'Saving...' : 'Save & Open Dashboard'}</span>
              </button>
            </form>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
