'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { ChevronLeft, ChevronRight, Info, List, LocateFixed, Map as MapIcon, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FoodCard } from '@/components/FoodCard';
import { FoodCardSkeleton } from '@/components/Skeletons';
import { FilterDrawer, FoodSearchBox } from '@/components/FindFoodFilters';
import { useApp } from '@/components/AppContext';
import { tr } from '@/services/i18n-labels';
import { apiRequest } from '@/services/api';
import { BENGALURU_CENTRE, Listing, demoListings, distanceKm, mapApiListing } from '@/lib/listings';
import {
  EMPTY_FILTERS,
  FindFilters,
  SORT_OPTIONS,
  SortKey,
  activeChips,
  filterCount,
  loadSavedFilters,
  matchesLocally,
  saveFilters,
  sortLocally,
  toQuery,
} from '@/lib/findFood';

const FoodMap = dynamic(() => import('@/components/FoodMap').then((m) => m.FoodMap), {
  ssr: false,
  loading: () => <div className="h-full min-h-[420px] rounded-[24px] bg-provecho-light animate-pulse" />,
});

const PAGE_SIZE = 12;

type QuickKey = 'all' | 'veg' | 'nonveg' | 'ready' | 'near' | 'expiring';

function quickOn(f: FindFilters, k: QuickKey): boolean {
  switch (k) {
    case 'veg':
      return f.diets.includes('vegetarian');
    case 'nonveg':
      return f.diets.includes('non_vegetarian');
    case 'ready':
      return f.availability.includes('ready_now');
    case 'near':
      return f.radiusKm === 3;
    case 'expiring':
      return f.availability.includes('expiring_soon');
    default:
      return filterCount(f) === 0;
  }
}

function quickToggle(f: FindFilters, k: QuickKey): FindFilters {
  const on = quickOn(f, k);
  const without = (list: string[], vals: string[]) => list.filter((x) => !vals.includes(x));
  switch (k) {
    case 'veg':
      return { ...f, diets: on ? without(f.diets, ['vegetarian', 'vegan']) : [...without(f.diets, ['vegetarian', 'vegan']), 'vegetarian', 'vegan'] };
    case 'nonveg':
      return { ...f, diets: on ? without(f.diets, ['non_vegetarian']) : [...f.diets, 'non_vegetarian'] };
    case 'ready':
      return { ...f, availability: on ? without(f.availability, ['ready_now']) : [...f.availability, 'ready_now'] };
    case 'near':
      return { ...f, radiusKm: on ? null : 3 };
    case 'expiring':
      return { ...f, availability: on ? without(f.availability, ['expiring_soon']) : [...f.availability, 'expiring_soon'] };
    default:
      return { ...EMPTY_FILTERS, sort: f.sort };
  }
}

export default function FindFoodPage() {
  const { t, lang } = useApp();
  const [filters, setFilters] = useState<FindFilters>(EMPTY_FILTERS);
  const [loaded, setLoaded] = useState(false);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ items: Listing[]; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [drawer, setDrawer] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [device, setDevice] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [recs, setRecs] = useState<any[] | null>(null);
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());
  const topRef = useRef<HTMLDivElement>(null);

  const origin = device ?? BENGALURU_CENTRE;

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('view') === 'map') setView('map');
    setFilters(loadSavedFilters());
    setLoaded(true);
    apiRequest<{ items: any[] }>('/listings/recommended')
      .then((r) => setRecs(r.items ?? []))
      .catch(() => setRecs(null));
  }, []);

  const applyFilters = useCallback((next: FindFilters) => {
    setFilters(next);
    setPage(1);
    saveFilters(next);
  }, []);

  // Ask for the device location only when distance matters and the person agrees.
  const locate = useCallback(() => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDevice({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => setLocating(false),
      { maximumAge: 300_000, timeout: 8000 },
    );
  }, []);

  useEffect(() => {
    if ((filters.radiusKm != null || filters.sort === 'nearest') && !device) locate();
  }, [filters.radiusKm, filters.sort, device, locate]);

  // Demo listings (only when the API has no real food or is unreachable), filtered in the browser.
  const demoFor = useCallback(
    (f: FindFilters) => {
      const all = demoListings().map((l) => ({ ...l, distanceKm: l.lat != null && l.lng != null ? distanceKm(origin, { lat: l.lat, lng: l.lng }) : null }));
      return sortLocally(all.filter((l) => matchesLocally(l, f, q)), f.sort);
    },
    [origin, q],
  );

  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    setError(null);
    const run = async () => {
      try {
        const res = await apiRequest<{ items: any[]; total: number }>(`/listings/nearby?${toQuery(filters, { q, origin, page, limit: PAGE_SIZE })}`);
        if (cancelled) return;
        const items = (res.items || []).map(mapApiListing);
        const realExists = items.some((l) => !l.isDemo) || res.total > 0;
        if (!realExists && filterCount(filters) === 0 && !q.trim()) {
          // Nothing real anywhere yet: show the labelled demo listings instead of an empty page.
          const d = demoFor(filters);
          setDemo(true);
          setResult({ items: d.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: d.length });
        } else if (demo && !realExists) {
          const d = demoFor(filters);
          setResult({ items: d.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: d.length });
        } else {
          setDemo(false);
          setResult({ items, total: res.total ?? items.length });
        }
      } catch {
        if (cancelled) return;
        const d = demoFor(filters);
        setDemo(true);
        setError('Could not reach the server, so these are sample listings.');
        setResult({ items: d.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: d.length });
      }
    };
    run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, q, page, loaded, device]);

  const chips = useMemo(() => activeChips(filters), [filters]);
  const pages = result ? Math.max(1, Math.ceil(result.total / PAGE_SIZE)) : 1;

  const scrollToCard = useCallback((id: string) => {
    const el = cardRefs.current.get(id);
    if (!el) return;
    setActiveId(id);
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.querySelector<HTMLElement>('a')?.focus({ preventScroll: true });
  }, []);

  const goPage = (p: number) => {
    setPage(p);
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const quick: { key: QuickKey; label: string }[] = [
    { key: 'all', label: t.filterAll },
    { key: 'veg', label: t.filterVeg },
    { key: 'nonveg', label: 'Non-Vegetarian' },
    { key: 'ready', label: t.filterReady },
    { key: 'near', label: t.filterNear },
    { key: 'expiring', label: t.filterExpiring },
  ];

  const items = result?.items ?? [];
  const cards = (
    <ul className={`grid gap-6 ${view === 'map' ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-1' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'}`} aria-label="Available food">
      {items.map((l) => (
        <li key={l.id}>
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
            <button type="button" className="seg-btn !min-h-[3rem] !px-5 inline-flex items-center gap-2" aria-pressed={view === 'list'} onClick={() => setView('list')}>
              <List className="w-4 h-4" aria-hidden="true" /> {t.listView}
            </button>
            <button type="button" className="seg-btn !min-h-[3rem] !px-5 inline-flex items-center gap-2" aria-pressed={view === 'map'} onClick={() => setView('map')}>
              <MapIcon className="w-4 h-4" aria-hidden="true" /> {t.mapView}
            </button>
          </div>
        </div>

        {recs && recs.length > 0 && (
          <section aria-labelledby="recs-title" className="space-y-3">
            <h2 id="recs-title" className="text-xl font-bold flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-provecho-primary" aria-hidden="true" /> Suggested for your organisation
            </h2>
            <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {recs.slice(0, 3).map((r) => (
                <li key={r.id} className="space-y-2">
                  <FoodCard listing={mapApiListing(r)} />
                  <ul className="text-sm text-provecho-muted list-disc pl-5" aria-label="Why this was suggested">
                    {(r.reasons ?? []).slice(0, 3).map((why: string) => (
                      <li key={why}>{why}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
            <p className="text-xs text-provecho-muted">
              Suggestions use your organisation&apos;s location, pickup distance, capacity and food preferences. They don&apos;t
              guarantee the food suits you or is safe: always check it. All other food is still listed below.
            </p>
          </section>
        )}

        <div ref={topRef} className="space-y-4 scroll-mt-28">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <FoodSearchBox
              value={q}
              placeholder="Search food, category, donor or area"
              onChange={(v) => {
                setQ(v);
                setPage(1);
              }}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn-secondary !py-2.5" onClick={() => setDrawer(true)} aria-haspopup="dialog">
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" /> {tr(lang, 'Filters')}
                {chips.length > 0 && (
                  <span className="ml-1 inline-flex min-w-[1.5rem] h-6 px-1.5 items-center justify-center rounded-full bg-provecho-primary text-white text-xs font-bold">
                    {chips.length}
                  </span>
                )}
              </button>
              <label className="flex flex-wrap items-center gap-2 text-sm max-w-full">
                <span className="font-semibold whitespace-nowrap">{tr(lang, 'Sort')}</span>
                <select
                  className="field !py-2.5 !w-auto max-w-full"
                  value={filters.sort}
                  onChange={(e) => applyFilters({ ...filters, sort: e.target.value as SortKey })}
                >
                  {SORT_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {tr(lang, s.label)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Quick filters">
            {quick.map((f) => (
              <button key={f.key} type="button" className="chip" aria-pressed={quickOn(filters, f.key)} onClick={() => applyFilters(quickToggle(filters, f.key))}>
                {f.label}
              </button>
            ))}
          </div>

          {chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2" aria-label="Selected filters">
              {chips.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-full bg-provecho-light text-provecho-primaryDark px-3 py-1.5 text-sm font-semibold"
                  onClick={() => applyFilters(c.remove(filters))}
                  aria-label={`Remove filter: ${c.label}`}
                >
                  {c.label} <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ))}
              <button type="button" className="text-sm font-semibold text-provecho-primary underline underline-offset-4 touch-target px-2" onClick={() => applyFilters({ ...EMPTY_FILTERS, sort: filters.sort })}>
                Reset all
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <p aria-live="polite" className="font-semibold">
              {result ? `${result.total} donation${result.total === 1 ? '' : 's'} match` : 'Loading…'}
            </p>
            {(filters.radiusKm != null || filters.sort === 'nearest') && (
              <p className="flex items-center gap-2 text-provecho-muted">
                {device ? (
                  'Distances from your location'
                ) : (
                  <>
                    Distances from Bengaluru city centre.
                    <button type="button" className="inline-flex items-center gap-1 font-semibold text-provecho-primary underline underline-offset-4" onClick={locate} disabled={locating}>
                      <LocateFixed className="w-4 h-4" aria-hidden="true" /> {locating ? 'Finding you…' : 'Use my location'}
                    </button>
                  </>
                )}
              </p>
            )}
          </div>
        </div>

        {demo && (
          <p role="status" className="flex items-start gap-2.5 rounded-2xl bg-provecho-accentTint text-provecho-accentText px-4 py-3 text-sm font-medium">
            <Info className="w-5 h-5 shrink-0" aria-hidden="true" />
            {error ?? t.demoNotice}
          </p>
        )}

        {result === null ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <FoodCardSkeleton key={i} />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="card p-10 text-center space-y-3">
            <p className="text-provecho-muted">
              {chips.length > 0 || q ? 'No food matches all of these filters right now.' : t.noResults}
            </p>
            {(chips.length > 0 || q) && (
              <div className="flex flex-wrap justify-center gap-2">
                {chips.length > 0 && (
                  <button type="button" className="btn-secondary !py-2" onClick={() => applyFilters({ ...EMPTY_FILTERS, sort: filters.sort })}>
                    Clear filters
                  </button>
                )}
                {q && (
                  <button type="button" className="btn-secondary !py-2" onClick={() => setQ('')}>
                    Clear search
                  </button>
                )}
              </div>
            )}
          </div>
        ) : view === 'list' ? (
          cards
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(380px,460px)_1fr] gap-6">
            <div className="order-2 xl:order-1 xl:max-h-[calc(100vh-9rem)] xl:overflow-y-auto xl:pr-2 xl:-mr-2 py-1">{cards}</div>
            <div className="order-1 xl:order-2 h-[420px] xl:h-[calc(100vh-9rem)] xl:sticky xl:top-28">
              <FoodMap listings={items} activeId={activeId} onPinHover={setActiveId} onPinClick={scrollToCard} className="h-full" />
            </div>
          </div>
        )}

        {result && pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-center gap-2 pt-2">
            <button type="button" className="btn-secondary !py-2 !px-3" disabled={page <= 1} onClick={() => goPage(page - 1)} aria-label="Previous page">
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            {Array.from({ length: pages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 1)
              .map((p, i, arr) => (
                <React.Fragment key={p}>
                  {i > 0 && arr[i - 1] !== p - 1 && <span aria-hidden="true">…</span>}
                  <button type="button" className="chip !min-w-[2.75rem] justify-center" aria-current={p === page ? 'page' : undefined} aria-pressed={p === page} onClick={() => goPage(p)}>
                    {p}
                  </button>
                </React.Fragment>
              ))}
            <button type="button" className="btn-secondary !py-2 !px-3" disabled={page >= pages} onClick={() => goPage(page + 1)} aria-label="Next page">
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </nav>
        )}
      </main>
      <FilterDrawer
        open={drawer}
        onClose={() => setDrawer(false)}
        value={filters}
        onApply={applyFilters}
        origin={origin}
        fromDevice={Boolean(device)}
        q={q}
        localCount={demo ? (f) => demoFor(f).length : undefined}
      />
      <Footer />
    </div>
  );
}
