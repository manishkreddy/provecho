'use client';

import React, { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import type * as Leaflet from 'leaflet';
import { BENGALURU_CENTRE, Listing } from '@/lib/listings';

interface FoodMapProps {
  listings: Listing[];
  activeId: string | null;
  onPinHover?: (id: string | null) => void;
  onPinClick?: (id: string) => void;
  className?: string;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/**
 * Leaflet + OpenStreetMap map with custom HTML pins that stay in sync with the
 * listing cards. Pins sit at approximate (rounded) coordinates only.
 */
export function FoodMap({ listings, activeId, onPinHover, onPinClick, className = '' }: FoodMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const markersRef = useRef<Map<string, Leaflet.Marker>>(new Map());
  const handlersRef = useRef({ onPinHover, onPinClick });
  handlersRef.current = { onPinHover, onPinClick };

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !containerRef.current || mapRef.current) return;
      const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView(
        [BENGALURU_CENTRE.lat, BENGALURU_CENTRE.lng],
        12,
      );
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(map);
      mapRef.current = map;
      syncMarkers(L);
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function syncMarkers(Lmod?: typeof Leaflet) {
    const map = mapRef.current;
    if (!map) return;
    const L = Lmod ?? (await import('leaflet')).default;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current.clear();

    const withCoords = listings.filter((l) => l.lat != null && l.lng != null);
    withCoords.forEach((l, i) => {
      const icon = L.divIcon({
        className: 'provecho-pin',
        html: `<div class="provecho-pin-dot"><span>${i + 1}</span></div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 34],
      });
      const marker = L.marker([l.lat!, l.lng!], {
        icon,
        title: `${l.title} — ${l.approximateArea} (approximate area)`,
        alt: l.title,
        keyboard: true,
      })
        .addTo(map)
        .bindTooltip(`<strong>${escapeHtml(l.title)}</strong><br/>${escapeHtml(l.approximateArea)} area`, {
          direction: 'top',
          offset: [0, -30],
        });
      marker.on('mouseover', () => handlersRef.current.onPinHover?.(l.id));
      marker.on('mouseout', () => handlersRef.current.onPinHover?.(null));
      marker.on('click', () => handlersRef.current.onPinClick?.(l.id));
      markersRef.current.set(l.id, marker);
    });

    if (withCoords.length > 1) {
      map.fitBounds(
        L.latLngBounds(withCoords.map((l) => [l.lat!, l.lng!] as [number, number])),
        { padding: [40, 40], maxZoom: 14 },
      );
    } else if (withCoords.length === 1) {
      map.setView([withCoords[0].lat!, withCoords[0].lng!], 14);
    }
    highlight(activeId);
  }

  function highlight(id: string | null) {
    markersRef.current.forEach((m, key) => {
      const el = m.getElement();
      if (!el) return;
      el.classList.toggle('is-active', key === id);
      m.setZIndexOffset(key === id ? 1000 : 0);
    });
  }

  useEffect(() => {
    syncMarkers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings]);

  useEffect(() => {
    highlight(activeId);
  }, [activeId]);

  return (
    <div className={`relative overflow-hidden rounded-[24px] border border-provecho-border bg-provecho-light ${className}`}>
      <div
        ref={containerRef}
        className="absolute inset-0 z-0"
        role="region"
        aria-label="Map of approximate food pickup areas. The same food is listed as cards."
      />
    </div>
  );
}
