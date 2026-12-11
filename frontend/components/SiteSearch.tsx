'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, HelpCircle, Search, Soup } from 'lucide-react';
import { Modal } from './Modal';
import { useApp } from './AppContext';
import { apiRequest } from '@/services/api';
import { Listing, demoListings, mapApiListing, withDemoFallback } from '@/lib/listings';

type Group = 'pages' | 'food' | 'faq';

interface Entry {
  id: string;
  group: Group;
  title: string;
  hint?: string;
  href: string;
  /** Lower-cased text the query is matched against. */
  haystack: string;
}

/** Lower-case and strip accents so "pulao" matches "Pulão". Indic scripts pass through unchanged. */
function normalize(s: string) {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
}

// Listings are fetched once per page load, the first time search opens.
let listingCache: Promise<Listing[]> | null = null;
function loadListings(): Promise<Listing[]> {
  if (!listingCache) {
    listingCache = apiRequest<{ items: any[] }>('/listings/nearby?limit=50')
      .then((res) => withDemoFallback((res.items || []).map(mapApiListing)).items)
      .catch(() => demoListings());
  }
  return listingCache;
}

/** Header search button + dialog. Opens with the button, "/" or Ctrl/Cmd+K. */
export function SiteSearch({ className = '' }: { className?: string }) {
  const { t } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [listings, setListings] = useState<Listing[]>([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Global shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    loadListings().then((items) => alive && setListings(items));
    return () => {
      alive = false;
    };
  }, [open]);

  const entries = useMemo<Entry[]>(() => {
    const pages: Omit<Entry, 'haystack' | 'group'>[] = [
      { id: 'home', title: t.navHome, hint: t.brandTagline, href: '/' },
      { id: 'find', title: t.navFindFood, hint: t.findSubtitle, href: '/find-food' },
      { id: 'map', title: `${t.navFindFood}: ${t.mapView}`, hint: t.nearbySubtitle, href: '/find-food?view=map' },
      { id: 'donate', title: t.navDonateFood, hint: t.donorStep1Desc, href: '/donate' },
      { id: 'how', title: t.navHowItWorks, hint: t.walkthroughTitle, href: '/how-it-works' },
      { id: 'faq', title: t.faqTitle, hint: t.faq.map((f) => f.q).join(' · '), href: '/#faq' },
      { id: 'signin', title: t.navSignIn, hint: 'Email code, no password', href: '/login' },
      { id: 'privacy', title: 'Privacy Policy', hint: 'What data we collect, who sees it, your rights', href: '/privacy' },
      { id: 'terms', title: 'Terms of Use', hint: 'Rules for donors, receivers and volunteers', href: '/terms' },
      { id: 'cookies', title: 'Cookie & Storage Policy', hint: 'No cookies or trackers; what is kept in your browser', href: '/cookies' },
      { id: 'refunds', title: 'Payments & Refunds', hint: 'Provecho is free: no payments or fees', href: '/refunds' },
      { id: 'dash-donor', title: 'Donor dashboard', hint: 'Your listings and requests', href: '/dashboard/donor' },
      { id: 'dash-receiver', title: 'Receiver dashboard', hint: 'Your requests and pickups', href: '/dashboard/receiver' },
      { id: 'dash-volunteer', title: 'Volunteer dashboard', hint: 'Pickups you can help with', href: '/dashboard/volunteer' },
      { id: 'notifications', title: 'Notifications', hint: 'Updates on your food and requests', href: '/notifications' },
    ];
    const out: Entry[] = pages.map((p) => ({ ...p, group: 'pages', haystack: normalize(`${p.title} ${p.hint ?? ''}`) }));
    for (const f of t.faq) {
      out.push({ id: `faq-${f.id}`, group: 'faq', title: f.q, hint: f.a, href: `/#faq-${f.id}`, haystack: normalize(`${f.q} ${f.a}`) });
    }
    for (const l of listings) {
      const hint = [l.categoryName, l.approximateArea, l.isDemo ? t.demoBadge : ''].filter(Boolean).join(' • ');
      out.push({
        id: `food-${l.id}`,
        group: 'food',
        title: l.title,
        hint,
        href: `/food/${l.id}`,
        haystack: normalize(`${l.title} ${l.description ?? ''} ${l.categoryName} ${l.approximateArea} ${l.donorOrgName ?? ''} ${l.dietaryTags.join(' ')}`),
      });
    }
    return out;
  }, [t, listings]);

  const results = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const order: Group[] = ['pages', 'food', 'faq'];
    return entries
      .filter((e) => words.every((w) => e.haystack.includes(w)))
      .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group))
      .slice(0, 12);
  }, [entries, query]);

  useEffect(() => setActive(0), [query]);

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  const go = (entry: Entry) => {
    close();
    // Hash links (FAQ answers) go through the browser so `hashchange` fires and the answer opens.
    if (entry.href.includes('#')) window.location.assign(entry.href);
    else router.push(entry.href);
  };

  const onInputKey = (e: React.KeyboardEvent) => {
    if (!results.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(results[active]);
    }
  };

  const groupLabel: Record<Group, string> = { pages: t.searchGroupPages, food: t.searchGroupFood, faq: t.searchGroupFaq };
  const GroupIcon = { pages: FileText, food: Soup, faq: HelpCircle };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.searchOpen}
        title={`${t.searchOpen} (/)`}
        className={`icon-btn ${className}`}
      >
        <Search className="w-5 h-5" aria-hidden="true" />
      </button>

      <Modal open={open} onClose={close} labelledBy="site-search-title" position="top" initialFocus={inputRef} className="max-w-xl p-0 overflow-hidden">
        <h2 id="site-search-title" className="sr-only">
          {t.searchTitle}
        </h2>
        <div className="flex items-center gap-3 px-5 pr-16 border-b border-provecho-border">
          <Search className="w-5 h-5 text-provecho-muted shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKey}
            placeholder={t.searchSitePlaceholder}
            aria-label={t.searchTitle}
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls="site-search-results"
            aria-activedescendant={results.length ? `site-search-${results[active]?.id}` : undefined}
            aria-autocomplete="list"
            className="flex-1 min-h-[3.75rem] bg-transparent text-[1.05rem] text-provecho-text placeholder:text-provecho-muted outline-none focus-visible:outline-none"
          />
        </div>

        <div className="max-h-[min(60vh,28rem)] overflow-y-auto p-2">
          {!query.trim() && <p className="px-3 py-6 text-sm text-provecho-muted text-center">{t.searchEmpty}</p>}
          {query.trim() && !results.length && (
            <p className="px-3 py-6 text-sm text-provecho-muted text-center" role="status">
              {t.searchNoMatch}
            </p>
          )}
          <ul id="site-search-results" role="listbox" aria-label={t.searchTitle}>
            {results.map((r, i) => {
              const Icon = GroupIcon[r.group];
              const showGroup = i === 0 || results[i - 1].group !== r.group;
              return (
                <React.Fragment key={r.id}>
                  {showGroup && (
                    <li role="presentation" className="px-3 pt-3 pb-1 text-xs font-bold uppercase tracking-wide text-provecho-muted">
                      {groupLabel[r.group]}
                    </li>
                  )}
                  <li
                    id={`site-search-${r.id}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(r)}
                    className={`flex items-start gap-3 rounded-2xl px-3 py-2.5 min-h-[3rem] cursor-pointer transition-colors ${
                      i === active ? 'bg-provecho-light' : ''
                    }`}
                  >
                    <Icon className="w-5 h-5 mt-0.5 text-provecho-primary shrink-0" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block font-semibold text-provecho-text truncate">{r.title}</span>
                      {r.hint && <span className="block text-sm text-provecho-muted truncate">{r.hint}</span>}
                    </span>
                  </li>
                </React.Fragment>
              );
            })}
          </ul>
        </div>
        <p className="px-5 py-2.5 border-t border-provecho-border text-xs text-provecho-muted">{t.searchShortcut}</p>
      </Modal>
    </>
  );
}
