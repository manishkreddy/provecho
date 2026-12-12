'use client';

import React from 'react';
import { Check } from 'lucide-react';
import { useApp } from './AppContext';
import { localeFor, tr } from '@/services/i18n-labels';

export const TRACKER_STAGES = ['Listed', 'Requested', 'Pickup Confirmed', 'Picked Up', 'Delivered'] as const;

/** Map backend claim + pickup statuses to a 0–4 tracker stage. */
export function trackerStageFor(claimStatus?: string, pickupStatus?: string): number {
  if (pickupStatus === 'delivered' || claimStatus === 'completed') return 4;
  if (pickupStatus === 'picked_up') return 3;
  if (
    claimStatus === 'accepted' ||
    pickupStatus === 'confirmed' ||
    pickupStatus === 'volunteer_assigned' ||
    pickupStatus === 'en_route'
  )
    return 2;
  if (claimStatus) return 1;
  return 0;
}

interface PickupTrackerProps {
  /** Index of the current (active) stage, 0–4. Stages before it are complete. */
  stage: number;
  /** Optional ISO timestamps per stage. */
  timestamps?: (string | null | undefined)[];
  nextAction?: { label: string; onClick: () => void; disabled?: boolean };
  title?: string;
  isDemo?: boolean;
  /** Step names. Defaults to the self-pickup steps; volunteer deliveries pass their own. */
  stages?: readonly string[];
}

function fmt(iso: string | null | undefined, locale: string) {
  if (!iso) return null;
  return new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** Five-stage claim & pickup tracker (spec §4.C). Horizontal on wide screens, vertical on phones. */
export function PickupTracker({ stage, timestamps = [], nextAction, title, isDemo, stages = TRACKER_STAGES }: PickupTrackerProps) {
  const { lang } = useApp();
  const T = (s: string) => tr(lang, s);
  const done = stage >= stages.length - 1;
  return (
    <div className="card p-5 sm:p-6 space-y-5">
      {(title || isDemo) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {title && <p className="font-bold text-provecho-text">{T(title)}</p>}
          {isDemo && (
            <span className="rounded-full bg-provecho-tint text-provecho-muted border border-provecho-border px-2.5 py-0.5 text-xs font-semibold">
              {T('Demo Data')}
            </span>
          )}
        </div>
      )}

      <ol className="flex flex-col md:flex-row md:items-start gap-0" aria-label={T('Pickup progress')}>
        {stages.map((label, i) => {
          const complete = i < stage || (done && i === stage);
          const active = i === stage && !done;
          const ts = fmt(timestamps[i], localeFor(lang));
          return (
            <li
              key={label}
              className="relative flex md:flex-col md:items-center md:text-center gap-3 md:gap-2 flex-1 pb-5 md:pb-0 last:pb-0"
              aria-current={active ? 'step' : undefined}
            >
              {/* connector */}
              {i < stages.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`absolute left-[19px] top-10 bottom-0 w-[3px] md:left-[calc(50%+22px)] md:right-[calc(-50%+22px)] md:top-[19px] md:bottom-auto md:w-auto md:h-[3px] rounded-full ${
                    i < stage ? 'bg-provecho-primary' : 'bg-provecho-border'
                  }`}
                />
              )}
              <span
                className={`relative z-10 shrink-0 w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border-[3px] ${
                  complete
                    ? 'bg-provecho-primary border-provecho-primary text-white'
                    : active
                      ? 'bg-white border-provecho-primary text-provecho-primary pulse-ring'
                      : 'bg-white border-provecho-border text-provecho-muted'
                }`}
              >
                {complete ? <Check className="w-5 h-5" strokeWidth={3} aria-hidden="true" /> : i + 1}
              </span>
              <span className="pt-1.5 md:pt-0">
                <span className={`block font-semibold leading-snug ${complete || active ? 'text-provecho-text' : 'text-provecho-muted'}`}>
                  {i + 1}. {T(label)}
                  <span className="sr-only"> {complete ? T('(done)') : active ? T('(current step)') : T('(not yet)')}</span>
                </span>
                {ts && <span className="block text-xs text-provecho-muted mt-0.5">{ts}</span>}
              </span>
            </li>
          );
        })}
      </ol>

      {nextAction && (
        <button type="button" className="btn-primary w-full sm:w-auto" onClick={nextAction.onClick} disabled={nextAction.disabled}>
          {T(nextAction.label)}
        </button>
      )}
    </div>
  );
}
