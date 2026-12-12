'use client';

import React, { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import type * as Leaflet from 'leaflet';
import { Navigation } from 'lucide-react';

export interface RouteStop {
  lat: number;
  lng: number;
  /** Short label shown on the pin tooltip, e.g. "Pick up". */
  label: string;
}

interface RouteMapProps {
  /** Stops in travel order: the first is where the trip starts. */
  stops: RouteStop[];
  /** Accessible name for the map region. */
  title: string;
  /** Text for the "open directions" link. */
  directionsLabel: string;
  /** Note under the map, e.g. that the line is straight, not the road. */
  note?: string;
  className?: string;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const valid = (s: RouteStop) =>
  Number.isFinite(s.lat) && Number.isFinite(s.lng) && Math.abs(s.lat) <= 90 && Math.abs(s.lng) <= 180;

/** Google Maps directions link (works in the app or the browser), stops in order. */
export function directionsUrl(stops: RouteStop[]): string | null {
  const s = stops.filter(valid);
  if (s.length === 0) return null;
  const p = (x: RouteStop) => `${x.lat.toFixed(6)},${x.lng.toFixed(6)}`;
  const dest = s[s.length - 1];
  const params = new URLSearchParams({ api: '1', destination: p(dest), travelmode: 'driving' });
  const middle = s.slice(0, -1);
  if (middle.length) params.set('waypoints', middle.map(p).join('|'));
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * Small Leaflet + OpenStreetMap map for one pickup or delivery: numbered pins
 * in travel order joined by a dashed straight line, and a directions link for
 * turn-by-turn navigation. Only shown to people who already see the exact
 * addresses (the volunteer on the task, the receiver collecting the food).
 */
export function RouteMap({ stops, title, directionsLabel, note, className = '' }: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const points = stops.filter(valid);
  const key = points.map((s) => `${s.lat},${s.lng},${s.label}`).join(';');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !containerRef.current || points.length === 0) return;
      mapRef.current?.remove();
      const map = L.map(containerRef.current, { scrollWheelZoom: false });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(map);
      points.forEach((s, i) => {
        const icon = L.divIcon({
          className: 'provecho-pin',
          html: `<div class="provecho-pin-dot"><span>${i + 1}</span></div>`,
          iconSize: [34, 34],
          iconAnchor: [17, 34],
        });
        L.marker([s.lat, s.lng], { icon, title: s.label, alt: s.label, keyboard: true })
          .addTo(map)
          .bindTooltip(escapeHtml(s.label), { direction: 'top', offset: [0, -30] });
      });
      if (points.length > 1) {
        L.polyline(points.map((s) => [s.lat, s.lng] as [number, number]), {
          color: '#2f7d4f',
          weight: 4,
          dashArray: '8 8',
          opacity: 0.8,
        }).addTo(map);
        map.fitBounds(L.latLngBounds(points.map((s) => [s.lat, s.lng] as [number, number])), { padding: [36, 36], maxZoom: 15 });
      } else {
        map.setView([points[0].lat, points[0].lng], 15);
      }
      mapRef.current = map;
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (points.length === 0) return null;
  const url = directionsUrl(points);

  return (
    <div className={`space-y-2 ${className}`}>
      <div
        ref={containerRef}
        role="region"
        aria-label={title}
        className="h-56 w-full overflow-hidden rounded-2xl border border-provecho-border bg-provecho-light"
      />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-provecho-muted">
        {note ? <span>{note}</span> : <span />}
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer" className="btn-secondary !py-1.5 !px-3 !text-xs inline-flex items-center gap-1.5">
            <Navigation className="w-3.5 h-3.5" aria-hidden="true" /> {directionsLabel}
          </a>
        )}
      </div>
    </div>
  );
}
