/**
 * Two-step sign-in (an authenticator app code) through Supabase Auth's TOTP
 * factors. Admin tools need it once an admin has set it up.
 */
import { supabase } from '@/services/supabase';

export interface TotpFactor {
  id: string;
  friendly_name?: string;
  status: 'verified' | 'unverified';
  created_at: string;
}

export async function listTotpFactors(): Promise<TotpFactor[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  return (data?.all ?? []).filter((f: any) => f.factor_type === 'totp') as TotpFactor[];
}

export async function currentLevel(): Promise<{ current: string | null; next: string | null }> {
  if (!supabase) return { current: null, next: null };
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return { current: data?.currentLevel ?? null, next: data?.nextLevel ?? null };
}

/** Starts adding an authenticator app. Returns the QR code (an SVG data URL) and the typed-in key. */
export async function startEnrolment(name: string) {
  if (!supabase) throw new Error('Sign-in is not configured');
  // A half-finished earlier attempt blocks a new one with the same name.
  for (const f of await listTotpFactors()) {
    if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: name });
  if (error) throw error;
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** Checks a 6-digit code. On success the session becomes a two-step (aal2) session. */
export async function verifyCode(factorId: string, code: string) {
  if (!supabase) throw new Error('Sign-in is not configured');
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) throw new Error(error.message?.includes('Invalid') ? 'That code is wrong or has expired. Try the newest one.' : error.message);
}

export async function removeFactor(factorId: string) {
  if (!supabase) throw new Error('Sign-in is not configured');
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) throw error;
}
