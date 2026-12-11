/**
 * First-party UTM capture. No third-party scripts and nothing is sent anywhere:
 * campaign tags from the landing URL are kept in memory, and written to this
 * browser's localStorage only if the visitor allowed "campaign info" in the
 * privacy banner. Read them back with getStoredUtm() (e.g. to attach to a
 * sign-up or donation later).
 */
import { Consent } from './consent';

export const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;
export type UtmKey = (typeof UTM_KEYS)[number];
export type UtmParams = Partial<Record<UtmKey, string>>;

export interface UtmTouch {
  params: UtmParams;
  landingPath: string;
  at: string;
}

export interface UtmRecord {
  /** The first campaign link this browser arrived from. */
  first: UtmTouch;
  /** The most recent one. */
  last: UtmTouch;
}

const STORAGE_KEY = 'provecho:utm';
const MAX_LEN = 100;

let pending: UtmTouch | null = null;

/** Keep tag values short and printable; they are display/analysis data only. */
function clean(value: string): string {
  return value
    .replace(/[\u0000-\u001F\u007F<>"'`]/g, '')
    .trim()
    .slice(0, MAX_LEN);
}

export function parseUtm(search: string): UtmParams | null {
  const qs = new URLSearchParams(search);
  const out: UtmParams = {};
  for (const key of UTM_KEYS) {
    const raw = qs.get(key);
    if (raw) {
      const v = clean(raw);
      if (v) out[key] = v;
    }
  }
  return Object.keys(out).length ? out : null;
}

/** Call once per page load. Stores immediately if consent is 'all', otherwise holds it until consent is given. */
export function captureUtm(consent: Consent | null): void {
  if (typeof window === 'undefined') return;
  const params = parseUtm(window.location.search);
  if (!params) return;
  pending = { params, landingPath: window.location.pathname, at: new Date().toISOString() };
  if (consent === 'all') persistPendingUtm();
}

export function persistPendingUtm(): void {
  if (!pending) return;
  try {
    const existing = getStoredUtm();
    const record: UtmRecord = { first: existing?.first ?? pending, last: pending };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    pending = null;
  } catch {
    /* storage unavailable */
  }
}

export function getStoredUtm(): UtmRecord | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as UtmRecord) : null;
  } catch {
    return null;
  }
}

export function clearStoredUtm(): void {
  pending = null;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
