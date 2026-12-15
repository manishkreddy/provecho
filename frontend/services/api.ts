import { supabase } from './supabase';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

/** Shown instead of the server's raw "Missing or invalid authorization token" text. */
export const SIGN_IN_REQUIRED_MESSAGE = 'Please sign in to continue. Your sign-in may have expired.';

/** An API error that keeps the HTTP status, so pages can tell "not signed in" (401) apart from other failures. */
export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export function isSignInRequired(err: unknown): boolean {
  return err instanceof ApiError && err.status === 401;
}

async function toApiError(res: Response): Promise<ApiError> {
  if (res.status === 401) return new ApiError(SIGN_IN_REQUIRED_MESSAGE, 401);
  const errBody = await res.json().catch(() => ({}));
  // The server's generic role check; say it in plain words.
  if (res.status === 403 && /do not have permission to perform this action/i.test(errBody.message || '')) {
    return new ApiError("Your account type can't do this. Sign in with the right kind of account (donor, receiver or volunteer) and try again.", 403);
  }
  return new ApiError(errBody.message || `Request failed (${res.status})`, res.status);
}

/** The site's login page, coming back to `path` (default: the current page) once signed in. */
export function loginHref(path?: string): string {
  const next = path ?? (typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/');
  return `/login?next=${encodeURIComponent(next)}`;
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) throw await toApiError(res);

  return res.json();
}

/** Fetches a protected file (e.g. a verification document) with the sign-in token and returns its bytes. */
export async function apiBlob(path: string): Promise<Blob> {
  const headers = new Headers();
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(`${API_BASE}${path}`, { headers });
  if (!res.ok) throw await toApiError(res);
  return res.blob();
}
