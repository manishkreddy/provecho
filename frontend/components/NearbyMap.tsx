'use client';

import React, { useEffect, useRef } from 'react';

interface MapMarker {
  id: string;
  title: string;
  lat: number;
  lng: number;
  area: string;
}

export function NearbyMap({ markers }: { markers: MapMarker[] }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let mapInstance: any;
    let isMounted = true;

    async function initMap() {
      const L = (await import('leaflet')).default;
      if (!isMounted || !containerRef.current) return;

      const center: [number, number] =
        markers.length > 0 ? [markers[0].lat, markers[0].lng] : [12.9716, 77.5946];

      mapInstance = L.map(containerRef.current).setView(center, 12);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(mapInstance);

      markers.forEach((m) => {
        L.circleMarker([m.lat, m.lng], {
          radius: 10,
          color: '#176B45',
          fillColor: '#2E9D68',
          fillOpacity: 0.85,
        })
          .addTo(mapInstance)
          .bindPopup(`<strong>${m.title}</strong><br/>${m.area} (Approximate area)`);
      });
    }

    initMap();
    return () => {
      isMounted = false;
      if (mapInstance) mapInstance.remove();
    };
  }, [markers]);

  return (
    <div className="rounded-2xl overflow-hidden border border-emerald-200 bg-provecho-light">
      <link
        rel="stylesheet"
        href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
        crossOrigin=""
      />
      <div
        ref={containerRef}
        className="w-full h-96"
        aria-label="Approximate locations of nearby available food donations"
      />
    </div>
  );
}
