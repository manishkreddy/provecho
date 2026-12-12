'use client';

import React, { useId, useState } from 'react';
import { Download, Share, SquarePlus } from 'lucide-react';
import { useInstallMode } from '@/lib/install';

/**
 * "Install app" button. Shows nothing when the site can't be installed here
 * or is already open as an installed app.
 * - Chrome / Edge / Samsung Internet: opens the browser's own install dialog.
 * - iPhone / iPad: explains the two taps in Safari's Share menu.
 */
export function InstallAppButton({ tone = 'light', className = '' }: { tone?: 'light' | 'dark'; className?: string }) {
  const { mode, promptInstall } = useInstallMode();
  const [showSteps, setShowSteps] = useState(false);
  const stepsId = useId();

  if (mode === 'none') return null;

  const buttonClass =
    tone === 'dark'
      ? 'inline-flex items-center gap-2 min-h-[3rem] px-4 rounded-full border border-white/40 text-white font-semibold text-sm hover:bg-white/10'
      : 'btn-secondary w-full';

  if (mode === 'prompt') {
    return (
      <button type="button" onClick={promptInstall} className={`${buttonClass} ${className}`}>
        <Download className="w-4 h-4" aria-hidden="true" />
        Install the Provecho app
      </button>
    );
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setShowSteps((s) => !s)}
        aria-expanded={showSteps}
        aria-controls={stepsId}
        className={buttonClass}
      >
        <Download className="w-4 h-4" aria-hidden="true" />
        Add Provecho to your home screen
      </button>
      {showSteps && (
        <ol
          id={stepsId}
          className={`mt-3 space-y-2 text-sm list-none ${tone === 'dark' ? 'text-[#CFE3D6]' : 'text-provecho-muted'}`}
        >
          <li className="flex items-center gap-2">
            <Share className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>1. In Safari, tap the Share button.</span>
          </li>
          <li className="flex items-center gap-2">
            <SquarePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>2. Choose “Add to Home Screen”, then tap Add.</span>
          </li>
        </ol>
      )}
    </div>
  );
}
