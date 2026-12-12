import React from 'react';
import { Award } from 'lucide-react';
import { BADGES } from '@/lib/reviews';

/** Earned recognition badges. Each one shows the rule it was earned by. */
export function DonorBadges({ badges, showRules = false }: { badges?: string[] | null; showRules?: boolean }) {
  const list = (badges ?? []).filter((b) => BADGES[b]);
  if (list.length === 0) return null;
  return (
    <ul className={showRules ? 'space-y-2' : 'flex flex-wrap gap-2'} aria-label="Badges">
      {list.map((b) => (
        <li key={b} className={showRules ? 'flex items-start gap-2' : ''}>
          <span
            title={BADGES[b].rule}
            className="inline-flex items-center gap-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200 px-2.5 py-1 text-xs font-bold whitespace-nowrap"
          >
            <Award className="w-3.5 h-3.5" aria-hidden="true" />
            {BADGES[b].label}
          </span>
          {showRules && <span className="text-sm text-provecho-muted">{BADGES[b].rule}</span>}
        </li>
      ))}
    </ul>
  );
}
