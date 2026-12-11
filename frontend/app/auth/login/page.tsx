'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mail, KeyRound, UserCheck, AlertCircle, ArrowRight } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { apiRequest } from '@/services/api';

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

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!supabase) {
      setError('Supabase Auth is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');
      return;
    }
    setLoading(true);
    try {
      const { error: authErr } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: true },
      });
      if (authErr) throw authErr;
      setStep('otp');
      setCountdown(60);
      setInfo('We sent a 6-digit verification code to your email address.');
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
    setLoading(true);
    try {
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: otp.trim(),
        type: 'email',
      });
      if (verifyErr) throw verifyErr;

      const me = await apiRequest<{ needsOnboarding: boolean; user?: { role: string } }>('/auth/me');
      if (me.needsOnboarding) {
        setStep('onboarding');
      } else {
        router.push(`/dashboard/${me.user?.role || 'donor'}`);
      }
    } catch (err: any) {
      setError(err.message || 'Invalid or expired code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiRequest('/auth/sync', {
        method: 'POST',
        body: JSON.stringify({ fullName, role }),
      });
      router.push(`/dashboard/${role}`);
    } catch (err: any) {
      setError(err.message || 'Could not save your profile.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white rounded-3xl border border-emerald-100 shadow-sm p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-2xl font-extrabold text-provecho-text">
              {step === 'email' && 'Sign in to Provecho'}
              {step === 'otp' && 'Enter Email Verification Code'}
              {step === 'onboarding' && 'Complete Your Profile'}
            </h1>
            <p className="text-sm text-provecho-muted">
              {step === 'email' && 'No password needed. We will send a one-time code to your email.'}
              {step === 'otp' && `Check ${email} for your 6-digit code.`}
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

          {error && (
            <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
              {error}
            </div>
          )}

          {info && !error && (
            <div role="status" className="p-3.5 rounded-xl bg-provecho-light border border-emerald-200 text-provecho-primary text-sm">
              {info}
            </div>
          )}

          {step === 'email' && (
            <form onSubmit={handleSendOtp} className="space-y-4">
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
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="touch-target w-full pl-11 pr-4 py-3 rounded-xl border border-emerald-200 focus:border-provecho-primary"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="touch-target w-full py-3.5 rounded-xl bg-provecho-primary text-white font-bold flex items-center justify-center gap-2 hover:bg-provecho-primaryDark transition disabled:opacity-60"
              >
                <span>{loading ? 'Sending Code...' : 'Send Verification Code'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div>
                <label htmlFor="otp" className="block text-sm font-semibold mb-1.5">
                  6-Digit Code
                </label>
                <div className="relative">
                  <KeyRound className="w-5 h-5 text-provecho-muted absolute left-3.5 top-3.5" aria-hidden="true" />
                  <input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                    className="touch-target w-full pl-11 pr-4 py-3 rounded-xl border border-emerald-200 tracking-widest font-semibold"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="touch-target w-full py-3.5 rounded-xl bg-provecho-primary text-white font-bold hover:bg-provecho-primaryDark transition disabled:opacity-60"
              >
                {loading ? 'Verifying...' : 'Verify & Continue'}
              </button>

              <div className="flex items-center justify-between text-xs text-provecho-muted pt-2">
                <button
                  type="button"
                  onClick={() => setStep('email')}
                  className="underline hover:text-provecho-text"
                >
                  Change email
                </button>
                <button
                  type="button"
                  disabled={countdown > 0}
                  onClick={handleSendOtp}
                  className="font-semibold text-provecho-primary disabled:text-provecho-muted"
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
                  className="touch-target w-full px-4 py-3 rounded-xl border border-emerald-200"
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

              <button
                type="submit"
                disabled={loading}
                className="touch-target w-full py-3.5 rounded-xl bg-provecho-primary text-white font-bold flex items-center justify-center gap-2 hover:bg-provecho-primaryDark transition"
              >
                <UserCheck className="w-5 h-5" aria-hidden="true" />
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
