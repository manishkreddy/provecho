import React from 'react';

/** Leaf + bowl brand mark (spec §2). */
export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="#176B45" />
      <path d="M9 17C9 20.866 12.134 24 16 24C19.866 24 23 20.866 23 17H9Z" fill="#FFFFFF" />
      <path d="M16 14C16 10.5 18.8 8 22 8C22 11.5 19.2 14 16 14Z" fill="#F4A340" />
    </svg>
  );
}
