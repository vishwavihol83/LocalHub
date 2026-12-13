'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Filter,
  MapPin,
  Navigation,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { OfferCard } from '@/components/offers/OfferCard';
import { useLocalHub } from '@/components/providers/LocalHubProvider';
import { ALLOWED_RADII, type AllowedRadius } from '@/lib/geo';
import type { OfferView } from '@/lib/types';

export function ExploreOffersClient({
  initialOffers,
}: {
  initialOffers: OfferView[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { cities, localities, categories, location, setLocationState, requestBrowserGps } =
    useLocalHub();

  const [offers, setOffers] = useState<OfferView[]>(initialOffers);
  const [loading, setLoading] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [citySlug, setCitySlug] = useState(searchParams.get('city') || 'all');
  const [localitySlug, setLocalitySlug] = useState(
    searchParams.get('locality') || 'all'
  );
  const [categorySlug, setCategorySlug] = useState(
    searchParams.get('category') || 'all'
  );
  const [radiusKm, setRadiusKm] = useState<AllowedRadius>(
    (Number(searchParams.get('radius')) as AllowedRadius) || location.radiusKm || 15
  );
  const [minDiscount, setMinDiscount] = useState<number>(
    Number(searchParams.get('minDiscount')) || 0
  );
  const [maxPrice, setMaxPrice] = useState<string>(
    searchParams.get('maxPrice') || ''
  );
  const [sort, setSort] = useState<string>(
    searchParams.get('sort') || 'trending'
  );

  // Sync URL query param changes via key on wrapper or explicit reset when searchParams string changes
  const spString = searchParams.toString();

  const buildFilterUrl = useCallback(() => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (citySlug && citySlug !== 'all') params.set('city', citySlug);
    if (localitySlug && localitySlug !== 'all')
      params.set('locality', localitySlug);
    if (categorySlug && categorySlug !== 'all')
      params.set('category', categorySlug);
    if (minDiscount > 0) params.set('minDiscount', String(minDiscount));
    if (maxPrice && Number(maxPrice) > 0) params.set('maxPrice', maxPrice);
    params.set('sort', sort);

    let lat = location.lat;
    let lng = location.lng;
    if (lat === null || lng === null) {
      if (localitySlug && localitySlug !== 'all') {
        const loc = localities.find((l) => l.slug === localitySlug);
        if (loc) {
          lat = loc.latitude;
          lng = loc.longitude;
        }
      } else if (citySlug && citySlug !== 'all') {
        const c = cities.find((x) => x.slug === citySlug);
        if (c) {
          lat = c.latitude;
          lng = c.longitude;
        }
      }
    }
    if (lat !== null && lng !== null) {
      params.set('lat', String(lat));
      params.set('lng', String(lng));
      params.set('radius', String(radiusKm));
    }
    return `/api/offers?${params.toString()}`;
  }, [
    categorySlug,
    cities,
    citySlug,
    localities,
    localitySlug,
    location.lat,
    location.lng,
    maxPrice,
    minDiscount,
    query,
    radiusKm,
    sort,
  ]);

  useEffect(() => {
    let active = true;
    const url = buildFilterUrl();
    fetch(url, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.offers)) {
          setOffers(data.offers);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildFilterUrl, spString]);

  const activeCityObj = cities.find((c) => c.slug === citySlug);
  const filteredLocalities = localities.filter(
    (l) => !activeCityObj || l.city_id === activeCityObj.id
  );

  const resetFilters = () => {
    setQuery('');
    setCitySlug('all');
    setLocalitySlug('all');
    setCategorySlug('all');
    setMinDiscount(0);
    setMaxPrice('');
    setRadiusKm(15);
    setSort('trending');
    router.replace('/explore');
  };

  const FiltersPanel = (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-[#14264B] flex items-center gap-2">
          <Filter className="h-4 w-4 text-[#2457D6]" />
          Filter Deals
        </h2>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#2457D6] hover:underline"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>

      {/* City */}
      <div>
        <label className="block text-xs font-semibold text-[#172033] mb-1.5">
          City
        </label>
        <select
          value={citySlug}
          onChange={(e) => {
            const val = e.target.value;
            setCitySlug(val);
            setLocalitySlug('all');
            const c = cities.find((x) => x.slug === val);
            if (c) {
              setLocationState({
                citySlug: c.slug,
                cityName: c.name,
                localitySlug: null,
                localityName: null,
                lat: c.latitude,
                lng: c.longitude,
                source: 'manual',
              });
            }
          }}
          className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3 py-2 text-sm text-[#172033] focus:border-[#2457D6] focus:outline-none"
        >
          <option value="all">All Active Cities</option>
          {cities.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}, {c.state}
            </option>
          ))}
        </select>
      </div>

      {/* Locality */}
      <div>
        <label className="block text-xs font-semibold text-[#172033] mb-1.5">
          Area / Locality
        </label>
        <select
          value={localitySlug}
          onChange={(e) => {
            const val = e.target.value;
            setLocalitySlug(val);
            const loc = localities.find((l) => l.slug === val);
            if (loc) {
              setLocationState({
                localitySlug: loc.slug,
                localityName: loc.name,
                lat: loc.latitude,
                lng: loc.longitude,
                source: 'manual',
              });
            }
          }}
          className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3 py-2 text-sm text-[#172033] focus:border-[#2457D6] focus:outline-none"
        >
          <option value="all">All Areas</option>
          {filteredLocalities.map((l) => (
            <option key={l.id} value={l.slug}>
              {l.name}
            </option>
          ))}
        </select>
      </div>

      {/* Distance Radius */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold text-[#172033]">
            Distance Radius
          </label>
          <button
            type="button"
            onClick={() => requestBrowserGps()}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2457D6] hover:underline"
          >
            <Navigation className="h-3 w-3" />
            Use GPS
          </button>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {ALLOWED_RADII.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRadiusKm(r)}
              className={`rounded-lg py-1.5 text-xs font-semibold border transition-colors ${
                radiusKm === r
                  ? 'border-[#2457D6] bg-[#EEF4FF] text-[#2457D6]'
                  : 'border-[#E8EDF5] bg-white text-[#68748A]'
              }`}
            >
              {r}k
            </button>
          ))}
        </div>
        <p className="text-[11px] text-[#68748A] mt-1">
          {location.lat !== null
            ? `Filtering within ${radiusKm} km of selected coordinates.`
            : 'Select a city/area or enable GPS to filter by exact distance.'}
        </p>
      </div>

      {/* Category */}
      <div>
        <label className="block text-xs font-semibold text-[#172033] mb-1.5">
          Category
        </label>
        <select
          value={categorySlug}
          onChange={(e) => setCategorySlug(e.target.value)}
          className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3 py-2 text-sm text-[#172033] focus:border-[#2457D6] focus:outline-none"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Minimum Discount */}
      <div>
        <label className="block text-xs font-semibold text-[#172033] mb-1.5">
          Minimum Discount
        </label>
        <select
          value={minDiscount}
          onChange={(e) => setMinDiscount(Number(e.target.value))}
          className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3 py-2 text-sm text-[#172033] focus:border-[#2457D6] focus:outline-none"
        >
          <option value={0}>Any Discount</option>
          <option value={20}>20% &amp; Above</option>
          <option value={30}>30% &amp; Above</option>
          <option value={40}>40% &amp; Above</option>
          <option value={50}>50% &amp; Above</option>
        </select>
      </div>

      {/* Max Offer Price */}
      <div>
        <label className="block text-xs font-semibold text-[#172033] mb-1.5">
          Max Offer Price (₹)
        </label>
        <input
          type="number"
          min={0}
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          placeholder="e.g., 2000"
          className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3 py-2 text-sm text-[#172033] focus:border-[#2457D6] focus:outline-none"
        />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <SiteHeader />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        {/* Top Banner */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#14264B]">
              Explore Live Offers
            </h1>
            <p className="text-sm text-[#68748A] mt-1">
              Showing verified active deals • Guest browsing enabled with zero login wall
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="h-4 w-4 text-[#68748A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, business, area..."
                className="w-full rounded-xl border border-[#E8EDF5] bg-white pl-9 pr-3 py-2 text-sm focus:border-[#2457D6] focus:outline-none"
              />
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort offers"
              className="rounded-xl border border-[#E8EDF5] bg-white px-3 py-2 text-sm font-semibold text-[#172033] focus:border-[#2457D6] focus:outline-none"
            >
              <option value="trending">Trending</option>
              <option value="nearest">Nearest</option>
              <option value="highest_discount">Highest Discount</option>
              <option value="newest">Newest</option>
              <option value="ending_soon">Ending Soon</option>
            </select>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF5] bg-white px-3 py-2 text-sm font-semibold text-[#14264B]"
            >
              <SlidersHorizontal className="h-4 w-4 text-[#2457D6]" />
              Filters
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block lg:col-span-3">
            <div className="sticky top-24 rounded-2xl border border-[#E8EDF5] bg-white p-5 shadow-xs">
              {FiltersPanel}
            </div>
          </aside>

          {/* Results Grid */}
          <div className="lg:col-span-9">
            <div className="mb-4 flex items-center justify-between text-xs text-[#68748A]">
              <span>
                {loading
                  ? 'Updating offers...'
                  : `${offers.length} live ${
                      offers.length === 1 ? 'offer' : 'offers'
                    } found`}
              </span>
              {citySlug !== 'all' && (
                <span className="inline-flex items-center gap-1 font-semibold text-[#2457D6]">
                  <MapPin className="h-3.5 w-3.5" />
                  {activeCityObj?.name || citySlug}
                </span>
              )}
            </div>

            {offers.length === 0 ? (
              <div className="rounded-2xl border border-[#E8EDF5] bg-white p-12 text-center">
                <p className="text-base font-bold text-[#14264B]">
                  No live offers match your current filters
                </p>
                <p className="text-sm text-[#68748A] mt-1">
                  Try widening your discovery radius or clearing a filter.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#2457D6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D47B5]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {offers.map((offer) => (
                  <OfferCard key={offer.id} offer={offer} />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end bg-[#14264B]/60 backdrop-blur-sm">
          <div className="w-full max-w-xs bg-white h-full p-5 overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E8EDF5]">
              <span className="text-base font-bold text-[#14264B]">
                Filters
              </span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded-lg p-1.5 text-[#68748A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {FiltersPanel}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="mt-6 w-full rounded-xl bg-[#2457D6] py-3 text-sm font-bold text-white"
            >
              Show {offers.length} Results
            </button>
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  );
}
