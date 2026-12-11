'use client';

import React, { useEffect, useState } from 'react';
import { Search, Map as MapIcon, List, CheckCircle2 } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { FoodCard, FoodCardProps } from '@/components/FoodCard';
import { NearbyMap } from '@/components/NearbyMap';
import { apiRequest } from '@/services/api';

const TRACKING_STEPS = [
  'Listed',
  'Requested',
  'Pickup Confirmed',
  'Picked Up',
  'Delivered',
];

function getStepIndex(claimStatus: string, pickupStatus?: string) {
  if (pickupStatus === 'delivered' || claimStatus === 'completed') return 4;
  if (pickupStatus === 'picked_up') return 3;
  if (claimStatus === 'accepted' || pickupStatus === 'confirmed') return 2;
  return 1;
}

export default function ReceiverDashboardPage() {
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState('');
  const [listings, setListings] = useState<FoodCardProps[]>([]);
  const [markers, setMarkers] = useState<any[]>([]);
  const [myClaims, setMyClaims] = useState<any[]>([]);

  const fetchListings = async () => {
    try {
      const qs = new URLSearchParams();
      if (searchQuery) qs.set('q', searchQuery);
      if (category) qs.set('category', category);
      const res = await apiRequest<{ items: any[] }>(`/listings/nearby?${qs.toString()}`);
      const mapped = (res.items || []).map((item) => ({
        id: item.id,
        title: item.title,
        availableQuantity: Number(item.available_quantity),
        quantityUnit: item.quantity_unit,
        approximateArea: `${item.approximate_area}, ${item.city}`,
        distanceKm: item.distance_km ? Number(item.distance_km) : null,
        preparedAt: item.prepared_at,
        safeUntil: item.safe_until,
        categoryName: item.category_name,
        donorOrgName: item.donor_org_name,
        imageUrl: item.image_urls?.[0],
        isDemo: item.is_demo,
      }));
      setListings(mapped);
      setMarkers(
        (res.items || [])
          .filter((i) => i.approx_lat && i.approx_lng)
          .map((i) => ({
            id: i.id,
            title: i.title,
            lat: Number(i.approx_lat),
            lng: Number(i.approx_lng),
            area: i.approximate_area,
          })),
      );
    } catch {
      // Fallback demo card when API is offline
      setListings([
        {
          id: '66666666-6666-6666-6666-666666666661',
          title: 'Vegetable Pulao & Dal Tadka (Demo)',
          availableQuantity: 50,
          quantityUnit: 'portions',
          approximateArea: 'Indiranagar 100ft Road, Bengaluru',
          distanceKm: 2.4,
          preparedAt: new Date(Date.now() - 3600_000).toISOString(),
          safeUntil: new Date(Date.now() + 3.5 * 3600_000).toISOString(),
          categoryName: 'Cooked Meals',
          donorOrgName: 'Green Leaf Kitchen (Demo)',
          isDemo: true,
        },
      ]);
      setMarkers([
        { id: 'demo-1', title: 'Vegetable Pulao (Demo)', lat: 12.98, lng: 77.64, area: 'Indiranagar' },
      ]);
    }
  };

  useEffect(() => {
    fetchListings();
    apiRequest<any[]>('/claims/mine')
      .then(setMyClaims)
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-provecho-text">Find Available Food</h1>
            <p className="text-sm text-provecho-muted mt-1">
              Browse nearby surplus food. Verified Food Receivers can request portions and track pickup progress.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-white p-1.5 rounded-xl border border-emerald-200">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={`touch-target px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-1.5 ${
                viewMode === 'list' ? 'bg-provecho-primary text-white' : 'text-provecho-text'
              }`}
            >
              <List className="w-4 h-4" aria-hidden="true" />
              <span>List View</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              aria-pressed={viewMode === 'map'}
              className={`touch-target px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-1.5 ${
                viewMode === 'map' ? 'bg-provecho-primary text-white' : 'text-provecho-text'
              }`}
            >
              <MapIcon className="w-4 h-4" aria-hidden="true" />
              <span>Map View</span>
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchListings();
          }}
          className="bg-white p-4 rounded-2xl border border-emerald-100 flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-provecho-muted absolute left-3.5 top-3.5" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search meals, produce, bread..."
              aria-label="Search available food"
              className="touch-target w-full pl-11 pr-4 py-2.5 rounded-xl border border-emerald-200"
            />
          </div>
          <select
            aria-label="Filter by food category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="touch-target px-4 py-2.5 rounded-xl border border-emerald-200 bg-white text-sm font-medium"
          >
            <option value="">All Categories</option>
            <option value="cooked-meals">Cooked Meals</option>
            <option value="fresh-produce">Fresh Fruits & Vegetables</option>
            <option value="bakery-bread">Bakery & Bread</option>
            <option value="dairy-beverages">Dairy & Beverages</option>
            <option value="packaged-grains">Packaged & Dry Grains</option>
          </select>
          <button
            type="submit"
            className="touch-target px-6 py-2.5 rounded-xl bg-provecho-primary text-white font-semibold text-sm"
          >
            Apply Filters
          </button>
        </form>

        {/* Map or List */}
        {viewMode === 'map' ? (
          <NearbyMap markers={markers} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {listings.map((item) => (
              <FoodCard key={item.id} {...item} />
            ))}
          </div>
        )}

        {/* Claim & Pickup Progress Tracker */}
        <section className="bg-white rounded-3xl border border-emerald-100 p-6 space-y-5">
          <h2 className="text-xl font-bold">My Requests & Pickup Tracking</h2>
          {myClaims.length === 0 ? (
            <p className="text-sm text-provecho-muted">
              Your active food requests and step-by-step pickup tracker will appear here once you sign in and request food.
            </p>
          ) : (
            <div className="space-y-6">
              {myClaims.map((claim) => {
                const activeIdx = getStepIndex(claim.status, claim.pickup_status);
                return (
                  <div key={claim.id} className="p-5 rounded-2xl bg-provecho-bg border border-emerald-100 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-lg">{claim.listing_title}</p>
                        <p className="text-sm text-provecho-muted">
                          {claim.requested_quantity} {claim.quantity_unit} • {claim.approximate_area}
                        </p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-provecho-light text-provecho-primary text-xs font-bold uppercase">
                        {claim.status}
                      </span>
                    </div>

                    {claim.exact_pickup_address && (
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm">
                        <strong>Authorized Pickup Address:</strong> {claim.exact_pickup_address}
                      </div>
                    )}

                    {/* Visual 5-stage progress tracker */}
                    <ol className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
                      {TRACKING_STEPS.map((label, idx) => {
                        const done = idx <= activeIdx;
                        return (
                          <li
                            key={label}
                            className={`p-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                              done
                                ? 'bg-provecho-primary text-white border-provecho-primary'
                                : 'bg-white text-provecho-muted border-emerald-100'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{label}</span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
