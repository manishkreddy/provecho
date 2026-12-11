'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Flip } from 'gsap/Flip';
import dynamic from 'next/dynamic';
import { List, Map as MapIcon, Search, Info } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FoodCard } from '@/components/FoodCard';
import { FoodCardSkeleton } from '@/components/Skeletons';
import { useApp } from '@/components/AppContext';
import { apiRequest } from '@/services/api';
import { BENGALURU_CENTRE, Listing, demoListings, distanceKm, hoursLeft, mapApiListing, withDemoFallback } from '@/lib/listings';
import { prefersReducedMotion } from '@/lib/motion';

const FoodMap = dynamic(() => import('@/components/FoodMap').then((m) => m.FoodMap), {
  ssr: false,
  loading: () => <div className="h-full min-h-[420px] rounded-[24px] bg-provecho-light animate-pulse" />,
});

type FilterKey = 'all' | 'ready' | 'veg' | 'near' | 'expiring';

function matchesFilter(l: Listing, key: FilterKey): boolean {
  switch (key) {
    case 'ready':
      return new Date(l.preparedAt).getTime() <= Date.now() && hoursLeft(l.safeUntil) > 1;
    case 'veg':
      return l.dietaryTags.includes('vegetarian') || l.dietaryTags.includes('vegan');
    case 'near':
      return l.distanceKm != null && l.distanceKm <= 3;
    case 'expiring':
      return hoursLeft(l.safeUntil) <= 2.5;
    default:
      return true;
  }
}

export default function FindFoodPage() {
  const { t } = useApp();
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [usingDemo, setUsingDemo] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [view, setView] = useState<'list' | 'map'>('list');
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [origin, setOrigin] = useState<{ lat: number; lng: number; fromDevice: boolean }>({
    ...BENGALURU_CENTRE,
    fromDevice: false,
  });
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('view') === 'map') setView('map');
  }, []);

  useEffect(() => {
    apiRequest<{ items: any[] }>('/listings/nearby?limit=50')
      .then((res) => {
        const { items, demoOnly } = withDemoFallback((res.items || []).map(mapApiListing));
        setListings(items);
        setUsingDemo(demoOnly);
      })
      .catch(() => {
        setListings(demoListings());
        setUsingDemo(true);
      });
  }, []);

  // Ask for the device location only when the person picks "Within 3 km".
  useEffect(() => {
    if (filter !== 'near' || origin.fromDevice || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setOrigin({ lat: pos.coords.latitude, lng: pos.coords.longitude, fromDevice: true }),
      () => {},
      { maximumAge: 300_000, timeout: 8000 },
    );
  }, [filter, origin.fromDevice]);

  const withDistance = useMemo(
    () =>
      (listings ?? []).map((l) => ({
        ...l,
        distanceKm:
          l.distanceKm ?? (l.lat != null && l.lng != null ? distanceKm(origin, { lat: l.lat, lng: l.lng }) : null),
      })),
    [listings, origin],
  );

  const searched = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? withDistance.filter((l) => `${l.title} ${l.categoryName} ${l.approximateArea}`.toLowerCase().includes(q))
      : withDistance;
  }, [withDistance, query]);

  const visible = useMemo(() => searched.filter((l) => matchesFilter(l, filter)), [searched, filter]);

  const counts = useMemo(() => {
    const keys: FilterKey[] = ['all', 'ready', 'veg', 'near', 'expiring'];
    return Object.fromEntries(keys.map((k) => [k, searched.filter((l) => matchesFilter(l, k)).length])) as Record<
      FilterKey,
      number
    >;
  }, [searched]);

  // Smooth reflow: remember where cards were, then FLIP them to their new places.
  const flipState = useRef<Flip.FlipState | null>(null);
  const captureLayout = () => {
    if (prefersReducedMotion()) return;
    gsap.registerPlugin(Flip);
    flipState.current = Flip.getState('[data-flip-id]');
  };
  useLayoutEffect(() => {
    const state = flipState.current;
    flipState.current = null;
    if (!state) return;
    const tween = Flip.from(state, {
      duration: 0.55,
      ease: 'power2.inOut',
      stagger: 0.02,
      onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, scale: 0.94 }, { autoAlpha: 1, scale: 1, duration: 0.45, ease: 'power2.out' }),
    });
    return () => {
      tween.progress(1).kill();
    };
  }, [visible]);

  const scrollToCard = useCallback((id: string) => {
    const el = cardRefs.current.get(id);
    if (!el) return;
    setActiveId(id);
    el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    const link = el.querySelector<HTMLElement>('a');
    link?.focus({ preventScroll: true });
  }, []);

  const filters: { key: FilterKey; label: string }[] = [
    { key: 'all', label: t.filterAll },
    { key: 'ready', label: t.filterReady },
    { key: 'veg', label: t.filterVeg },
    { key: 'near', label: t.filterNear },
    { key: 'expiring', label: t.filterExpiring },
  ];

  const cards = (
    <ul
      className={`grid gap-6 ${view === 'map' ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-1' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'}`}
      aria-label="Available food"
    >
      {visible.map((l) => (
        <li key={l.id} data-flip-id={l.id}>
          <FoodCard
            listing={l}
            highlighted={activeId === l.id}
            onHover={setActiveId}
            ref={(el) => {
              if (el) cardRefs.current.set(l.id, el);
              else cardRefs.current.delete(l.id);
            }}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 w-full max-w-[1400px] mx-auto px-[4%] pt-10 pb-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h1 className="text-[clamp(2.2rem,4vw,3.25rem)] text-provecho-text">{t.findTitle}</h1>
            <p className="mt-2 text-[1.05rem] text-provecho-muted">{t.findSubtitle}</p>
          </div>
          <div className="seg-group !p-1" role="group" aria-label="Choose view">
            <button
              type="button"
              className="seg-btn !min-h-[3rem] !px-5 inline-flex items-center gap-2"
              aria-pressed={view === 'list'}
              onClick={() => setView('list')}
            >
              <List className="w-4 h-4" aria-hidden="true" /> {t.listView}
            </button>
            <button
              type="button"
              className="seg-btn !min-h-[3rem] !px-5 inline-flex items-center gap-2"
              aria-pressed={view === 'map'}
              onClick={() => setView('map')}
            >
              <MapIcon className="w-4 h-4" aria-hidden="true" /> {t.mapView}
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center gap-4">
          <label className="relative flex-1 max-w-md">
            <span className="sr-only">Search food</span>
            <Search className="w-5 h-5 text-provecho-muted absolute left-4 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                captureLayout();
                setQuery(e.target.value);
              }}
              placeholder={t.searchPlaceholder}
              className="field !rounded-full !pl-12"
            />
          </label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter food">
            {filters.map((f) => (
              <button
                key={f.key}
                type="button"
                className="chip"
                aria-pressed={filter === f.key}
                onClick={() => {
                  if (f.key === filter) return;
                  captureLayout();
                  setFilter(f.key);
                }}
              >
                {f.label}
                <span
                  className={`inline-flex min-w-[1.6rem] h-6 px-1.5 items-center justify-center rounded-full text-xs font-bold ${
                    filter === f.key ? 'bg-provecho-primaryDark text-white' : 'bg-provecho-tint text-provecho-muted'
                  }`}
                >
                  <span className="sr-only">(</span>
                  {listings ? counts[f.key] : '–'}
                  <span className="sr-only"> listings)</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {filter === 'near' && !origin.fromDevice && (
          <p className="text-sm text-provecho-muted">
            Showing distance from Bengaluru city centre. Allow location access to measure from where you are.
          </p>
        )}

        {usingDemo && (
          <p
            role="status"
            className="flex items-start gap-2.5 rounded-2xl bg-provecho-accentTint text-provecho-accentText px-4 py-3 text-sm font-medium"
          >
            <Info className="w-5 h-5 shrink-0" aria-hidden="true" />
            {t.demoNotice}
          </p>
        )}

        <p className="sr-only" aria-live="polite">
          {listings ? `${visible.length} food listings shown` : ''}
        </p>

        {listings === null ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <FoodCardSkeleton key={i} />
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="card p-10 text-center text-provecho-muted">{t.noResults}</div>
        ) : view === 'list' ? (
          cards
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(380px,460px)_1fr] gap-6">
            <div className="order-2 xl:order-1 xl:max-h-[calc(100vh-9rem)] xl:overflow-y-auto xl:pr-2 xl:-mr-2 py-1">
              {cards}
            </div>
            <div className="order-1 xl:order-2 h-[420px] xl:h-[calc(100vh-9rem)] xl:sticky xl:top-28">
              <FoodMap
                listings={visible}
                activeId={activeId}
                onPinHover={setActiveId}
                onPinClick={scrollToCard}
                className="h-full"
              />
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
