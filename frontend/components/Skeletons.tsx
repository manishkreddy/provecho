import React from 'react';

/** Shimmering placeholder with the same shape as a FoodCard, shown while listings load. */
export function FoodCardSkeleton() {
  return (
    <div className="card p-5 flex flex-col gap-4" aria-hidden="true">
      <div className="skeleton aspect-[16/10] rounded-2xl" />
      <div className="skeleton h-6 w-3/4 rounded-full" />
      <div className="skeleton h-4 w-1/2 rounded-full" />
      <div className="flex gap-2">
        <div className="skeleton h-7 w-20 rounded-full" />
        <div className="skeleton h-7 w-24 rounded-full" />
      </div>
      <div className="skeleton h-12 w-full rounded-full mt-2" />
    </div>
  );
}

/** Generic block placeholder. */
export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div className={`skeleton rounded-2xl ${className}`} aria-hidden="true" />;
}
