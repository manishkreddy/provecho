'use client';

import React from 'react';
import Link from 'next/link';
import { Clock, MapPin, Package, ShieldCheck, ArrowRight, AlertTriangle } from 'lucide-react';
import { useApp } from './AppContext';

export interface FoodCardProps {
  id: string;
  title: string;
  availableQuantity: number;
  quantityUnit: string;
  approximateArea: string;
  distanceKm?: number | null;
  preparedAt: string;
  safeUntil: string;
  categoryName: string;
  imageUrl?: string;
  donorOrgName?: string;
  estimatedValueInr?: number;
  isDemo?: boolean;
}

export function FoodCard({
  id,
  title,
  availableQuantity,
  quantityUnit,
  approximateArea,
  distanceKm,
  safeUntil,
  categoryName,
  imageUrl,
  donorOrgName,
  estimatedValueInr,
  isDemo,
}: FoodCardProps) {
  const { t } = useApp();

  const hoursLeft = Math.max(
    0,
    Math.round(((new Date(safeUntil).getTime() - Date.now()) / 3600000) * 10) / 10,
  );
  const isUrgent = hoursLeft <= 2;

  return (
    <article className="bg-white rounded-2xl border border-emerald-100 shadow-sm hover:shadow-md transition overflow-hidden flex flex-col">
      {/* Image + Badges */}
      <div className="relative h-44 bg-provecho-light">
        <img
          src={
            imageUrl ||
            'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80'
          }
          alt={`${title} surplus food donation`}
          className="w-full h-full object-cover"
          loading="lazy"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-2">
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white/95 text-provecho-primary shadow-sm">
            {categoryName}
          </span>
          {isUrgent && (
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 flex items-center gap-1 shadow-sm">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Urgent ({hoursLeft}h left)</span>
            </span>
          )}
        </div>
        {isDemo && (
          <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-900/80 text-white">
            {t.demoBadge}
          </span>
        )}
      </div>

      {/* Content */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <h3 className="font-bold text-lg text-provecho-text leading-snug">{title}</h3>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-provecho-primary bg-provecho-light px-2.5 py-0.5 rounded-full">
              ₹0 • Free Donation
            </span>
            {typeof estimatedValueInr === 'number' && (
              <span className="text-provecho-muted font-medium">
                Est. Value ₹{estimatedValueInr.toLocaleString('en-IN')}
              </span>
            )}
          </div>
          {donorOrgName && (
            <p className="text-xs font-medium text-provecho-primary flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{donorOrgName}</span>
            </p>
          )}

          <dl className="grid grid-cols-2 gap-2 text-sm text-provecho-muted pt-1">
            <div className="flex items-center gap-1.5">
              <Package className="w-4 h-4 text-provecho-secondary shrink-0" aria-hidden="true" />
              <dd className="font-semibold text-provecho-text">
                {availableQuantity} {quantityUnit}
              </dd>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-provecho-accent shrink-0" aria-hidden="true" />
              <dd>{hoursLeft > 0 ? `${hoursLeft}h safe window` : 'Check deadline'}</dd>
            </div>
            <div className="col-span-2 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-provecho-primary shrink-0" aria-hidden="true" />
              <dd className="truncate">
                {approximateArea}
                {typeof distanceKm === 'number' ? ` • ~${distanceKm} km away` : ''}
              </dd>
            </div>
          </dl>
        </div>

        <Link
          href={`/food/${id}`}
          className="touch-target w-full py-3 px-4 rounded-xl bg-provecho-primary text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-provecho-primaryDark transition"
        >
          <span>{t.requestThisFood}</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
