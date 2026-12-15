'use client';

import React, { useState } from 'react';
import { BadgeCheck, MapPin, Truck, Users } from 'lucide-react';
import { DemoNgo } from '@/lib/demoNgos';

/** Card for a verified food receiver. Only demo receivers exist so far, so the badge is always shown. */
export function NgoCard({ ngo }: { ngo: DemoNgo }) {
  const initials = ngo.name
    .split(' ')
    .filter((w) => /^[A-Z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('');
  const [imgOk, setImgOk] = useState(Boolean(ngo.image));
  return (
    <article className="group card overflow-hidden h-full flex flex-col transition-[transform,box-shadow] duration-300 motion-safe:hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(28,36,31,0.08)]">
      {imgOk && ngo.image && (
        <div className="relative aspect-[16/10] overflow-hidden bg-provecho-tint">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ngo.image}
            alt={`Photo for ${ngo.name}, ${ngo.type.toLowerCase()} in ${ngo.area}`}
            loading="lazy"
            onError={() => setImgOk(false)}
            className="w-full h-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
          />
          <span className="absolute bottom-2 left-2 rounded-full bg-black/55 text-white px-2 py-0.5 text-[11px] font-medium">
            Illustrative photo
          </span>
        </div>
      )}
      <div className="p-5 flex-1 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <span className="shrink-0 w-12 h-12 rounded-2xl bg-provecho-accentTint text-provecho-accentText font-display text-lg font-semibold flex items-center justify-center">
          {initials}
        </span>
        <span className="rounded-full bg-provecho-tint text-provecho-muted border border-provecho-border px-2.5 py-0.5 text-xs font-semibold">
          Demo Data
        </span>
      </div>
      <div>
        <h3 className="font-bold text-lg leading-snug text-provecho-text flex items-center gap-1.5">
          {ngo.name}
          <BadgeCheck className="w-5 h-5 text-provecho-primary shrink-0" aria-label="Verified receiver" />
        </h3>
        <p className="text-sm text-provecho-muted">{ngo.type}</p>
      </div>
      <p className="text-sm text-provecho-muted leading-relaxed">{ngo.about}</p>
      <ul className="flex flex-wrap gap-1.5" aria-label="Most needed">
        {ngo.needs.map((n) => (
          <li key={n} className="tag !bg-provecho-light !text-provecho-primaryDark !border-provecho-light">
            {n}
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-2 grid grid-cols-1 gap-1.5 text-sm font-medium text-provecho-text">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-provecho-primary" aria-hidden="true" /> {ngo.area} area
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Users className="w-4 h-4 text-provecho-primary" aria-hidden="true" /> Serves about {ngo.servesPerDay} meals a day
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Truck className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
          {ngo.hasTransport ? 'Collects food itself' : 'Needs a volunteer for pickup'}
        </span>
      </div>
      </div>
    </article>
  );
}
