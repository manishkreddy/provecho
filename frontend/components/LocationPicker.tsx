'use client';

import React, { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import type * as Leaflet from 'leaflet';

interface LocationPickerProps {
  lat: number;
  lng: number;
  onChange: (pos: { lat: number; lng: number }) => void;
}

/** Leaflet map with one draggable pin for the donor's pickup point. */
export function LocationPicker({ lat, lng, onChange }: LocationPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const markerRef = useRef<Leaflet.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (cancelled || !containerRef.current || mapRef.current) return;
      const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView([lat, lng], 15);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);
      const icon = L.divIcon({
        className: 'provecho-pin is-active',
        html: '<div class="provecho-pin-dot"><span>•</span></div>',
        iconSize: [34, 34],
        iconAnchor: [17, 34],
      });
      const marker = L.marker([lat, lng], {
        icon,
        draggable: true,
        keyboard: true,
        title: 'Pickup point. Drag to adjust.',
        alt: 'Pickup point',
      }).addTo(map);
      marker.on('dragend', () => {
        const p = marker.getLatLng();
        onChangeRef.current({ lat: p.lat, lng: p.lng });
      });
      map.on('click', (e: Leaflet.LeafletMouseEvent) => {
        marker.setLatLng(e.latlng);
        onChangeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng });
      });
      mapRef.current = map;
      markerRef.current = marker;
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Follow external changes (address search).
  useEffect(() => {
    const marker = markerRef.current;
    const map = mapRef.current;
    if (!marker || !map) return;
    const cur = marker.getLatLng();
    if (Math.abs(cur.lat - lat) > 1e-6 || Math.abs(cur.lng - lng) > 1e-6) {
      marker.setLatLng([lat, lng]);
      map.setView([lat, lng], Math.max(map.getZoom(), 15));
    }
  }, [lat, lng]);

  return (
    <div className="relative h-72 rounded-[20px] overflow-hidden border border-provecho-border bg-provecho-light">
      <div
        ref={containerRef}
        className="absolute inset-0 z-0"
        role="region"
        aria-label="Map to fine-tune your pickup point. Drag the pin or tap the map. Optional."
      />
    </div>
  );
}
