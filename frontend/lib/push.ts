/**
 * Phone and browser push for this device (Firebase Cloud Messaging web push).
 * The backend sends the pushes (backend/src/notifications/push.service.ts);
 * this file only asks permission and hands the device token to the API.
 * One device per account: turning push on here replaces any earlier device.
 */

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;

/** Remembers that this browser is the one that turned push on, so only it refreshes the token. */
const DEVICE_FLAG = 'provecho-push-device';

export type PushSupport = 'ok' | 'not_set_up' | 'unsupported' | 'blocked';

export function pushSupport(): PushSupport {
  if (!config.apiKey || !config.projectId || !config.messagingSenderId || !config.appId || !vapidKey) return 'not_set_up';
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'denied') return 'blocked';
  return 'ok';
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const reg = await navigator.serviceWorker.register('/push-sw.js', { scope: '/push/' });
  const worker = reg.installing || reg.waiting;
  if (worker && !reg.active) {
    await new Promise<void>((resolve) => {
      worker.addEventListener('statechange', () => worker.state === 'activated' && resolve());
    });
  }
  return reg;
}

async function messaging() {
  const [{ initializeApp, getApps }, m] = await Promise.all([import('firebase/app'), import('firebase/messaging')]);
  if (!(await m.isSupported())) throw new Error('This browser does not support push alerts.');
  const app = getApps().find((a) => a.name === 'provecho') ?? initializeApp(config as Record<string, string>, 'provecho');
  return { m, messaging: m.getMessaging(app) };
}

/** Asks permission and returns this device's push token. */
export async function getDeviceToken(askPermission = true): Promise<string> {
  if (askPermission && Notification.permission !== 'granted') {
    const result = await Notification.requestPermission();
    if (result !== 'granted') throw new Error('Alerts are blocked for this site. Allow notifications in your browser settings, then try again.');
  }
  const { m, messaging: msg } = await messaging();
  const token = await m.getToken(msg, { vapidKey, serviceWorkerRegistration: await registration() });
  if (!token) throw new Error('Could not get a push token for this device.');
  localStorage.setItem(DEVICE_FLAG, '1');
  return token;
}

/** Forgets this device's token in Firebase. Best effort. */
export async function forgetDevice(): Promise<void> {
  localStorage.removeItem(DEVICE_FLAG);
  try {
    const { m, messaging: msg } = await messaging();
    await m.deleteToken(msg);
  } catch {
    // The backend already stopped sending; nothing else to do.
  }
}

export function isPushDevice(): boolean {
  try {
    return localStorage.getItem(DEVICE_FLAG) === '1';
  } catch {
    return false;
  }
}
