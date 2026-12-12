'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, MapPin, Search } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FormAlert } from '@/components/FormAlert';
import { VerifiedDonorBadge } from '@/components/DonorBadge';
import { DonorBadges } from '@/components/DonorBadges';
import { Stars } from '@/components/Stars';
import { ratingNote } from '@/lib/reviews';
import { apiRequest } from '@/services/api';
import { DONOR_CATEGORIES, donorCategoryLabel, donorSubtypeLabel, sampleSizeNote } from '@/lib/donors';

const PAGE_SIZE = 12;

export default function DonorDirectoryPage() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [verified, setVerified] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: any[]; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
    if (query) params.set('q', query);
    if (category) params.set('category', category);
    if (verified) params.set('verified', 'true');
    setLoading(true);
    apiRequest<{ items: any[]; total: number }>(`/donors?${params}`)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch(() => setError('The donor directory could not be loaded. Please try again in a moment.'))
      .finally(() => setLoading(false));
  }, [query, category, verified, page]);

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 w-full max-w-6xl mx-auto px-[4%] py-10 space-y-6">
        <div>
          <h1 className="text-[clamp(2.2rem,4vw,3rem)] text-provecho-text">Food donors</h1>
          <p className="text-provecho-muted mt-1 max-w-2xl">
            Restaurants, caterers, hostels, hotels and others who share surplus food on Provecho. Only donors who chose to
            be listed appear here. Totals count donations that reached a receiver.
          </p>
        </div>

        <form
          className="card p-4 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setQuery(q.trim());
          }}
          role="search"
        >
          <div className="flex-1 min-w-[14rem]">
            <label htmlFor="donor-q" className="block text-sm font-semibold mb-1.5">
              Name or area
            </label>
            <input id="donor-q" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. caterers in Jayanagar" maxLength={80} />
          </div>
          <div>
            <label htmlFor="donor-cat" className="block text-sm font-semibold mb-1.5">
              Type
            </label>
            <select
              id="donor-cat"
              className="field !w-auto"
              value={category}
              onChange={(e) => {
                setPage(1);
                setCategory(e.target.value);
              }}
            >
              <option value="">All donors</option>
              {DONOR_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="chip"
            aria-pressed={verified}
            onClick={() => {
              setPage(1);
              setVerified((v) => !v);
            }}
          >
            Verified only
          </button>
          <button type="submit" className="btn-primary !px-5">
            <Search className="w-5 h-5" aria-hidden="true" />
            Search
          </button>
        </form>

        {error && <FormAlert tone="error">{error}</FormAlert>}

        <p className="text-sm text-provecho-muted" aria-live="polite">
          {loading ? 'Loading donors…' : data ? `${data.total} donor${data.total === 1 ? '' : 's'} found` : ''}
        </p>

        {loading && !data ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-provecho-primary" aria-hidden="true" />
          </div>
        ) : data && data.items.length === 0 ? (
          <div className="card p-8 text-center text-provecho-muted">
            No donors match that yet. Try another type, or clear the search.
          </div>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data?.items.map((d) => (
              <li key={d.id}>
                <Link href={`/donors/${d.id}`} className="card p-5 flex flex-col gap-2 h-full hover:border-provecho-primary transition-colors">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-lg text-provecho-text">{d.display_name}</span>
                    {d.is_verified && <VerifiedDonorBadge />}
                  </div>
                  <span className="text-sm text-provecho-muted">
                    {donorSubtypeLabel(d.donor_category, d.donor_subtype) ?? donorCategoryLabel(d.donor_category)}
                  </span>
                  <span className="flex items-center gap-1.5 text-sm text-provecho-muted">
                    <MapPin className="w-4 h-4 text-provecho-primary" aria-hidden="true" />
                    {d.public_area}
                    {d.city ? `, ${d.city}` : ''}
                  </span>
                  {d.rating?.count > 0 && (
                    <span className="flex items-center gap-2 text-sm">
                      <Stars value={Number(d.rating.average)} />
                      <strong>{Number(d.rating.average).toFixed(1)}</strong>
                      <span className="text-provecho-muted">{ratingNote(d.rating)}</span>
                    </span>
                  )}
                  <DonorBadges badges={d.badges} />
                  <span className="mt-auto pt-2 text-sm">
                    <strong>{Math.round(d.meals_donated)}</strong> meals shared •{' '}
                    <span className="text-provecho-muted">{sampleSizeNote(d.completed_donations)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {pages > 1 && (
          <nav className="flex items-center justify-center gap-3" aria-label="Pages">
            <button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </button>
            <span className="text-sm">
              Page {page} of {pages}
            </span>
            <button type="button" className="btn-secondary" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
              Next
            </button>
          </nav>
        )}
      </main>
      <Footer />
    </div>
  );
}
