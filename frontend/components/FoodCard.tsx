'use client';

import React, { forwardRef, useState } from 'react';
import Link from 'next/link';
import { Clock, MapPin, Package, Leaf, Snowflake, Flame, AlertTriangle, Utensils, BadgeCheck, Star } from 'lucide-react';
import { DIET_TYPES, donorCategoryLabel, freshnessLabel, labelFor } from '@/lib/donors';
import { tr } from '@/services/i18n-labels';
import { useApp } from './AppContext';
import {
  Listing,
  allergenLabel,
  formatClock,
  formatTimeLeft,
  hoursLeft,
  quantityLabel,
  storageLabel,
} from '@/lib/listings';
import { useNow } from '@/lib/useNow';

interface FoodCardProps {
  listing: Listing;
  highlighted?: boolean;
  /** Preview mode (donate wizard): no link, CTA is inert. */
  preview?: boolean;
  onHover?: (id: string | null) => void;
  headingLevel?: 'h2' | 'h3';
}

export const FoodCard = forwardRef<HTMLElement, FoodCardProps>(function FoodCard(
  { listing, highlighted = false, preview = false, onHover, headingLevel = 'h3' },
  ref,
) {
  const { t, lang } = useApp();
  const [imgFailed, setImgFailed] = useState(false);
  const now = useNow(30_000); // re-render so the countdown stays live
  const left = hoursLeft(listing.safeUntil);
  const windowMs = new Date(listing.safeUntil).getTime() - new Date(listing.preparedAt).getTime();
  const freshness = windowMs > 0 ? Math.min(1, Math.max(0, (new Date(listing.safeUntil).getTime() - now) / windowMs)) : 0;
  const urgent = left <= 2;
  const Heading = headingLevel;
  const storage = storageLabel(listing.storageMethod);
  const isVeg = listing.dietType
    ? listing.dietType === 'vegetarian' || listing.dietType === 'vegan'
    : listing.dietaryTags.some((d) => d === 'vegetarian' || d === 'vegan');
  const dietLabel = labelFor(DIET_TYPES, listing.dietType) ?? (isVeg ? 'Vegetarian' : null);
  const donorName = listing.donorOrgName || (listing.donorCategory ? `a ${donorCategoryLabel(listing.donorCategory).toLowerCase()}` : null);

  return (
    <article
      ref={ref}
      data-listing-id={listing.id}
      onMouseEnter={() => onHover?.(listing.id)}
      onMouseLeave={() => onHover?.(null)}
      onFocusCapture={() => onHover?.(listing.id)}
      onBlurCapture={() => onHover?.(null)}
      className={`group card p-5 flex flex-col gap-4 transition-[box-shadow,border-color,transform] duration-300 motion-safe:hover:-translate-y-1 ${
        highlighted
          ? 'border-provecho-primary shadow-[0_0_0_3px_rgba(23,107,69,0.25),0_18px_40px_rgba(23,107,69,0.12)]'
          : 'hover:shadow-[0_18px_40px_rgba(28,36,31,0.08)]'
      }`}
    >
      <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-gradient-to-br from-provecho-light to-provecho-accentTint">
        {listing.imageUrl && !imgFailed ? (
          <img
            src={listing.imageUrl}
            alt={`Photo of ${listing.title}`}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-[900ms] ease-out motion-safe:group-hover:scale-[1.06]"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-provecho-primary/40">
            <Utensils className="w-14 h-14" aria-hidden="true" />
          </div>
        )}

        {/* Time pill and Demo badge share one row so long (Kannada/Hindi) text wraps instead of overlapping. */}
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <span
            className={`min-w-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.82rem] font-bold shadow-sm ${
              urgent
                ? 'bg-provecho-accentTint text-provecho-accentText ring-1 ring-provecho-accent/40'
                : 'bg-white/95 text-provecho-primaryDark'
            }`}
          >
            {urgent ? (
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {t.safeUntil} {formatClock(listing.safeUntil, lang)} • {formatTimeLeft(listing.safeUntil)} {t.left}
            </span>
          </span>

          {listing.isDemo && (
            <span className="shrink-0 rounded-full bg-provecho-text/80 text-white px-2.5 py-1 text-xs font-semibold">
              {t.demoBadge}
            </span>
          )}
        </div>

        {/* Freshness bar: share of the safe-to-eat window still remaining (the pill above says it in words) */}
        <div className="absolute inset-x-3 bottom-3 h-2 rounded-full bg-white/75 backdrop-blur overflow-hidden" aria-hidden="true">
          <div
            className="h-full rounded-full transition-[width,background-color] duration-700"
            style={{
              width: `${Math.max(4, freshness * 100)}%`,
              backgroundColor: freshness > 0.5 ? '#2E9D68' : freshness > 0.25 ? '#E8A33A' : '#E07A2E',
            }}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Heading className="!font-sans text-[1.25rem] font-bold leading-snug tracking-normal text-provecho-text">
          {listing.title}
        </Heading>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-provecho-light text-provecho-primaryDark px-3 py-1 text-sm font-bold">
            <Package className="w-4 h-4" aria-hidden="true" />
            {quantityLabel(listing.availableQuantity, listing.quantityUnit)}
          </span>
          {donorName && (
            <span className="inline-flex items-center gap-1 text-sm text-provecho-muted">
              from {donorName}
              {listing.donorVerified && (
                <BadgeCheck className="w-4 h-4 text-provecho-primary" aria-label="Verified donor" role="img" />
              )}
            </span>
          )}
          {listing.donorRating != null && (listing.donorReviewCount ?? 0) > 0 && (
            <span
              className="inline-flex items-center gap-1 text-sm text-provecho-muted"
              aria-label={`Donor rated ${listing.donorRating.toFixed(1)} out of 5 from ${listing.donorReviewCount} review${listing.donorReviewCount === 1 ? '' : 's'}`}
            >
              <Star className="w-4 h-4 text-amber-500 fill-amber-400" aria-hidden="true" />
              <strong className="text-provecho-text">{listing.donorRating.toFixed(1)}</strong>
              <span aria-hidden="true">({listing.donorReviewCount})</span>
            </span>
          )}
        </div>
      </div>

      <ul className="flex flex-wrap gap-1.5" aria-label="Safety and dietary details">
        {freshnessLabel(listing.freshness) && (
          <li className="tag !bg-provecho-light !text-provecho-primaryDark !border-provecho-light">
            {tr(lang, 'Freshness')}: {tr(lang, freshnessLabel(listing.freshness)!)}
          </li>
        )}
        {dietLabel && (
          <li className={isVeg ? 'tag !bg-provecho-light !text-provecho-primaryDark !border-provecho-light' : 'tag'}>
            {isVeg && <Leaf className="w-3.5 h-3.5" aria-hidden="true" />} {dietLabel}
          </li>
        )}
        {storage && (
          <li className="tag">
            {listing.storageMethod === 'hot_held' ? (
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            ) : listing.storageMethod === 'refrigerated' || listing.storageMethod === 'frozen' ? (
              <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
            ) : null}
            {storage}
          </li>
        )}
        {listing.allergens.map((a) => (
          <li key={a} className="tag">
            {allergenLabel(a)}
          </li>
        ))}
        {listing.allergens.length === 0 && <li className="tag">No allergens declared</li>}
      </ul>

      <p className="flex items-center gap-1.5 text-sm font-medium text-provecho-muted">
        <MapPin className="w-4 h-4 text-provecho-primary shrink-0" aria-hidden="true" />
        <span>
          {listing.distanceKm != null ? `~${listing.distanceKm.toFixed(1)} km ${t.away} • ` : ''}
          {listing.approximateArea} {t.area}
        </span>
      </p>
      {listing.estTransportCost != null && (
        <p className="text-xs text-provecho-muted -mt-1">
          Est. transport: about ₹{Math.round(listing.estTransportCost)} fuel by two-wheeler, round trip. Food and platform: ₹0.
        </p>
      )}

      <div className="mt-auto pt-1">
        {preview ? (
          <span className="btn-primary w-full !h-12 !py-0 opacity-90" aria-hidden="true">
            {t.requestThisFood}
          </span>
        ) : (
          <Link
            href={`/food/${listing.id}`}
            className="btn-primary w-full !h-12 !py-0"
            aria-label={`${t.requestThisFood}: ${listing.title}`}
          >
            {t.requestThisFood}
          </Link>
        )}
      </div>
    </article>
  );
});

export type { Listing };
