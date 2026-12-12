'use client';

import React, { useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { PushSupport, forgetDevice, getDeviceToken, isPushDevice, pushSupport } from '@/lib/push';

/** "Alerts on this device" switch for the notification settings. English only for now. */
export function PushToggle({
  enabled,
  serverReady,
  onChange,
  onMessage,
}: {
  enabled: boolean;
  serverReady: boolean;
  onChange: (on: boolean) => void;
  onMessage: (m: { tone: 'success' | 'error'; text: string }) => void;
}) {
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const s = pushSupport();
    setSupport(s);
    // Tokens can change; the browser that turned push on keeps the server's copy fresh.
    if (s === 'ok' && enabled && Notification.permission === 'granted' && isPushDevice()) {
      getDeviceToken(false)
        .then((fcmToken) => apiRequest('/notifications/preferences', { method: 'PATCH', body: JSON.stringify({ pushEnabled: true, fcmToken }) }))
        .catch(() => undefined);
    }
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (support === null) return null;

  const ready = support === 'ok' && serverReady;
  const note =
    support === 'not_set_up' || !serverReady
      ? 'Phone alerts are not switched on for Provecho yet.'
      : support === 'unsupported'
        ? 'This browser cannot show alerts. On iPhone, add Provecho to your Home Screen first, then open it from there.'
        : support === 'blocked'
          ? 'Alerts are blocked for this site. Allow notifications in your browser settings, then come back.'
          : null;

  const toggle = async (on: boolean) => {
    setBusy(true);
    try {
      if (on) {
        const fcmToken = await getDeviceToken();
        await apiRequest('/notifications/preferences', { method: 'PATCH', body: JSON.stringify({ pushEnabled: true, fcmToken }) });
        onChange(true);
        onMessage({ tone: 'success', text: 'Alerts are on for this device.' });
      } else {
        await apiRequest('/notifications/preferences', { method: 'PATCH', body: JSON.stringify({ pushEnabled: false }) });
        await forgetDevice();
        onChange(false);
        onMessage({ tone: 'success', text: 'Alerts are off.' });
      }
    } catch (err: any) {
      setSupport(pushSupport());
      onMessage({ tone: 'error', text: err?.message || 'Could not change alerts. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="py-3 flex items-start justify-between gap-4">
      <div>
        <p className="font-semibold flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
          Alerts on this phone or computer
        </p>
        <p className="text-sm text-provecho-muted">
          Pop-up alerts for the same updates, even when Provecho is closed. One device at a time: turning this on here replaces any other device.
        </p>
        {note && <p className="text-sm text-amber-800 mt-1">{note}</p>}
      </div>
      <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
        <input
          type="checkbox"
          className="sr-only peer"
          checked={enabled}
          disabled={busy || (!ready && !enabled)}
          onChange={(e) => toggle(e.target.checked)}
          aria-label="Alerts on this phone or computer"
        />
        <span className="w-11 h-6 rounded-full bg-slate-300 peer-checked:bg-provecho-primary peer-disabled:opacity-50 peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-provecho-primary transition-colors" />
        <span className="absolute left-0.5 top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </label>
    </li>
  );
}
