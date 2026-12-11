import React from 'react';
import { BadgeCheck } from 'lucide-react';

/** "Verified donor" pill. Only shown when an admin checked the donor's organisation. */
export function VerifiedDonorBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-provecho-light text-provecho-primaryDark px-2.5 py-1 text-xs font-bold ${className}`}
    >
      <BadgeCheck className="w-4 h-4" aria-hidden="true" />
      Verified donor
    </span>
  );
}
