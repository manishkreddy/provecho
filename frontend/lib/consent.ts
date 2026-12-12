/**
 * The privacy banner's choice. Provecho sets no cookies of its own; everything
 * is localStorage on the visitor's device. 'essential' = sign-in and display
 * preferences only. 'all' = also keep campaign (UTM) tags, see lib/utm.ts.
 */
export type Consent = 'all' | 'essential';

const STORAGE_KEY = 'provecho:consent';
/** Fired by the footer's "Privacy choices" link to reopen the banner. */
export const OPEN_PRIVACY_EVENT = 'provecho:open-privacy';

export function getConsent(): Consent | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === 'all' || v === 'essential' ? v : null;
  } catch {
    return null;
  }
}

export function setConsent(value: Consent): void {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* ignore */
  }
}

export function openPrivacyChoices(): void {
  window.dispatchEvent(new Event(OPEN_PRIVACY_EVENT));
}

/**
 * If someone is signed in, also keep their choice on the server so it can be
 * shown later (DPDP Act). Signed-out visitors' choices stay on their device only.
 */
export async function recordConsentOnServer(value: Consent): Promise<void> {
  try {
    const [{ supabase }, { apiRequest }, { LEGAL_VERSION }] = await Promise.all([
      import('@/services/supabase'),
      import('@/services/api'),
      import('@/lib/legal'),
    ]);
    const { data } = (await supabase?.auth.getSession()) ?? { data: null };
    if (!data?.session) return;
    await apiRequest('/users/me/consents', {
      method: 'POST',
      body: JSON.stringify({ type: 'device_storage', choice: value, version: LEGAL_VERSION }),
    });
  } catch {
    /* The choice still applies on this device. */
  }
}
