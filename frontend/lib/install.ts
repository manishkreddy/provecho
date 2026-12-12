'use client';

import { useEffect, useState } from 'react';

/**
 * "Add Provecho to the home screen" support.
 *
 * Chrome, Edge and Samsung Internet fire `beforeinstallprompt` once per page load when the
 * site can be installed. We keep that event here, at module level, so an install button that
 * mounts later (for example inside the mobile menu) can still use it.
 * iPhone and iPad Safari never fire it: there the user adds the site from the Share menu,
 * so we show short instructions instead.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // We show our own button instead of the browser's mini bar.
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    notify();
  });
}

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    // iOS Safari's own flag for a site opened from the home screen.
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac, so also check for a touch screen.
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export type InstallMode = 'none' | 'prompt' | 'ios';

/** Which kind of install help this browser can use right now. */
export function useInstallMode() {
  const [mode, setMode] = useState<InstallMode>('none');

  useEffect(() => {
    const update = () => {
      if (installed || isStandalone()) setMode('none');
      else if (deferred) setMode('prompt');
      else if (isIos()) setMode('ios');
      else setMode('none');
    };
    update();
    listeners.add(update);
    return () => {
      listeners.delete(update);
    };
  }, []);

  const promptInstall = async () => {
    const event = deferred;
    if (!event) return;
    deferred = null; // The browser lets each event be used once.
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === 'accepted') installed = true;
    notify();
  };

  return { mode, promptInstall };
}
