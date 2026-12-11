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
