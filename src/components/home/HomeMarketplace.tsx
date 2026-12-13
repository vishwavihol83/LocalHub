'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Cpu,
  Dumbbell,
  GraduationCap,
  MapPin,
  Navigation,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  Ticket,
  Utensils,
  Wrench,
} from 'lucide-react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { OfferCard } from '@/components/offers/OfferCard';
import { useLocalHub } from '@/components/providers/LocalHubProvider';
import { ALLOWED_RADII, type AllowedRadius } from '@/lib/geo';
import type { BusinessView, Category, OfferView } from '@/lib/types';

interface HomeMarketplaceProps {
  initialOffers: OfferView[];
  initialBusinesses: BusinessView[];
  initialCategories: Category[];
}

function CategoryIcon({ slug }: { slug: string }) {
  const cls = 'h-5 w-5';
  switch (slug) {
    case 'restaurants-cafes':
      return <Utensils className={cls} />;
    case 'shopping-fashion':
      return <ShoppingBag className={cls} />;
    case 'beauty-wellness':
      return <Sparkles className={cls} />;
    case 'fitness-lifestyle':
      return <Dumbbell className={cls} />;
    case 'electronics':
      return <Cpu className={cls} />;
    case 'education':
      return <GraduationCap className={cls} />;
    case 'events-experiences':
      return <Ticket className={cls} />;
    case 'home-services':
      return <Wrench className={cls} />;
    default:
      return <Tag className={cls} />;
  }
}

function OfferRowSection({
  title,
  subtitle,
  offers,
  viewAllHref,
  badgeText,
}: {
  title: string;
  subtitle?: string;
  offers: OfferView[];
  viewAllHref: string;
  badgeText?: string;
}) {
  if (offers.length === 0) return null;

  return (
    <section className="py-8 border-t border-[#E8EDF5]/70 first:border-t-0">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-bold text-[#14264B] tracking-tight">
              {title}
            </h2>
            {badgeText && (
              <span className="rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-[11px] font-bold text-[#2457D6]">
                {badgeText}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-sm text-[#68748A] mt-0.5">{subtitle}</p>
          )}
        </div>
        <Link
          href={viewAllHref}
          className="inline-flex items-center gap-1 text-sm font-semibold text-[#2457D6] hover:underline shrink-0"
        >
          View all
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {offers.slice(0, 4).map((offer) => (
          <OfferCard key={offer.id} offer={offer} />
        ))}
      </div>
    </section>
  );
}

export function HomeMarketplace({
  initialOffers,
  initialBusinesses,
  initialCategories,
}: HomeMarketplaceProps) {
  const router = useRouter();
  const {
    cities,
    location,
    setLocationState,
    requestBrowserGps,
    user,
  } = useLocalHub();

  const [offers, setOffers] = useState<OfferView[]>(initialOffers);
  const [businesses, setBusinesses] = useState<BusinessView[]>(initialBusinesses);
  const [now] = useState<number>(() => Date.now());
  const [heroSearch, setHeroSearch] = useState('');
  const [heroCity, setHeroCity] = useState<string>('all');
  const [heroRadius, setHeroRadius] = useState<AllowedRadius>(15);

  useEffect(() => {
    // Re-query when user logs in or chooses GPS coordinates so distances/favourites reflect accurately
    const params = new URLSearchParams();
    if (location.lat !== null && location.lng !== null) {
      params.set('lat', String(location.lat));
      params.set('lng', String(location.lng));
    }
    fetch(`/api/offers?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.offers)) setOffers(data.offers);
      })
      .catch(() => {});

    fetch(`/api/businesses?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.businesses)) setBusinesses(data.businesses);
      })
      .catch(() => {});
  }, [location.lat, location.lng, user?.id]);

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (heroSearch.trim()) params.set('q', heroSearch.trim());
    if (heroCity !== 'all') {
      params.set('city', heroCity);
      const matched = cities.find((c) => c.slug === heroCity);
      if (matched) {
        setLocationState({
          citySlug: matched.slug,
          cityName: matched.name,
          localitySlug: null,
          localityName: null,
          radiusKm: heroRadius,
          lat: matched.latitude,
          lng: matched.longitude,
          source: 'manual',
        });
      }
    }
    params.set('radius', String(heroRadius));
    router.push(`/explore?${params.toString()}`);
  };

  // Derive the 13 homepage sections from genuinely live, approved offers
  const trendingNearYou = [...offers]
    .sort((a, b) => Number(b.is_trending) - Number(a.is_trending))
    .slice(0, 4);

  const todaysBestDeals = [...offers]
    .sort((a, b) => {
      const pctA =
        a.discount_type === 'percentage'
          ? a.discount_value
          : a.original_price && a.offer_price !== null
          ? ((a.original_price - a.offer_price) / a.original_price) * 100
          : 0;
      const pctB =
        b.discount_type === 'percentage'
          ? b.discount_value
          : b.original_price && b.offer_price !== null
          ? ((b.original_price - b.offer_price) / b.original_price) * 100
          : 0;
      return pctB - pctA;
    })
    .slice(0, 4);

  const endingSoon = [...offers]
    .filter((o) => new Date(o.end_date).getTime() - now <= 1000 * 60 * 60 * 72)
    .sort(
      (a, b) => new Date(a.end_date).getTime() - new Date(b.end_date).getTime()
    );
  const endingSoonFallback =
    endingSoon.length > 0
      ? endingSoon
      : [...offers].sort(
          (a, b) =>
            new Date(a.end_date).getTime() - new Date(b.end_date).getTime()
        );

  const byCat = (slug: string) =>
    offers.filter((o) => o.category.slug === slug);

  const recentlyAdded = [...offers].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-to-br from-[#14264B] via-[#1B3770] to-[#2457D6] text-white">
          <div
            className="absolute inset-0 opacity-15 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 25%, #ffffff 1px, transparent 1px), radial-gradient(circle at 80% 70%, #ffffff 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          />
          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-3.5 py-1 text-xs font-semibold text-blue-100 mb-5">
                <MapPin className="h-3.5 w-3.5 text-sky-300" />
                Live in Ahmedabad &amp; Gandhinagar • Expanding Across All India
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
                Discover Amazing Offers Around You
              </h1>
              <p className="mt-4 text-base sm:text-lg text-blue-100/90 max-w-2xl leading-relaxed">
                Explore the best local deals, discounts and experiences near your
                location. Browse freely with zero login required.
              </p>
            </div>

            {/* Hero Search & Location Bar */}
            <form
              onSubmit={handleHeroSubmit}
              className="mt-8 rounded-2xl bg-white p-2.5 shadow-2xl border border-white/20 grid grid-cols-1 md:grid-cols-12 gap-2 text-[#172033]"
            >
              <div className="md:col-span-5 relative flex items-center">
                <Search className="h-4 w-4 text-[#68748A] absolute left-3.5" />
                <input
                  type="text"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Search cafes, salons, fashion, electronics..."
                  className="w-full rounded-xl bg-[#F7F9FC] pl-10 pr-4 py-3 text-sm font-medium text-[#172033] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2457D6]/20"
                />
              </div>

              <div className="md:col-span-3 relative flex items-center">
                <MapPin className="h-4 w-4 text-[#2457D6] absolute left-3.5 pointer-events-none" />
                <select
                  value={heroCity}
                  onChange={(e) => setHeroCity(e.target.value)}
                  aria-label="Select city"
                  className="w-full rounded-xl bg-[#F7F9FC] pl-10 pr-3 py-3 text-sm font-semibold text-[#172033] focus:outline-none"
                >
                  <option value="all">Ahmedabad &amp; Gandhinagar</option>
                  {cities.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}, {c.state}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 flex items-center">
                <select
                  value={heroRadius}
                  onChange={(e) =>
                    setHeroRadius(Number(e.target.value) as AllowedRadius)
                  }
                  aria-label="Select discovery radius"
                  className="w-full rounded-xl bg-[#F7F9FC] px-3.5 py-3 text-sm font-semibold text-[#172033] focus:outline-none"
                >
                  {ALLOWED_RADII.map((r) => (
                    <option key={r} value={r}>
                      Within {r} km
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 flex gap-2">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2457D6] px-5 py-3 text-sm font-bold text-white hover:bg-[#1D47B5] transition-colors cursor-pointer"
                >
                  Explore
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>

            {/* Quick actions under search */}
            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-blue-100">
              <button
                type="button"
                onClick={() => requestBrowserGps()}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-3 py-1.5 font-semibold text-white transition-colors"
              >
                <Navigation className="h-3.5 w-3.5" />
                Detect My GPS Location
              </button>
              <span className="text-blue-200/80">Popular areas:</span>
              {[
                { label: 'SG Highway', href: '/explore?city=ahmedabad&locality=sg-highway' },
                { label: 'Navrangpura', href: '/explore?city=ahmedabad&locality=navrangpura' },
                { label: 'Kudasan', href: '/explore?city=gandhinagar&locality=kudasan' },
                { label: 'GIFT City', href: '/explore?city=gandhinagar&locality=gift-city' },
              ].map((area) => (
                <Link
                  key={area.label}
                  href={area.href}
                  className="rounded-full border border-white/20 px-3 py-1 hover:bg-white/15 font-medium"
                >
                  {area.label}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Marketplace Sections */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
          {/* 1. Trending Near You */}
          <OfferRowSection
            title="Trending Near You"
            subtitle="Most explored verified offers in Ahmedabad & Gandhinagar right now"
            offers={trendingNearYou}
            viewAllHref="/explore?sort=trending"
            badgeText="LIVE"
          />

          {/* 2. Today's Best Deals */}
          <OfferRowSection
            title="Today's Best Deals"
            subtitle="Highest verified savings curated for today"
            offers={todaysBestDeals}
            viewAllHref="/explore?sort=highest_discount"
          />

          {/* 3. Offers Ending Soon */}
          <OfferRowSection
            title="Offers Ending Soon"
            subtitle="Claim these local promotions before they expire"
            offers={endingSoonFallback}
            viewAllHref="/explore?sort=ending_soon"
            badgeText="ENDING SOON"
          />

          {/* 4. Popular Categories */}
          <section className="py-8 border-t border-[#E8EDF5]/70">
            <div className="flex items-end justify-between mb-5">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#14264B] tracking-tight">
                  Popular Categories
                </h2>
                <p className="text-sm text-[#68748A] mt-0.5">
                  Browse local deals across everyday lifestyle categories
                </p>
              </div>
              <Link
                href="/categories"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#2457D6] hover:underline"
              >
                All categories
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {initialCategories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/categories/${cat.slug}`}
                  className="group flex flex-col items-center text-center rounded-2xl border border-[#E8EDF5] bg-white p-4 hover:border-[#2457D6]/40 hover:shadow-md transition-all"
                >
                  <div className="h-11 w-11 rounded-xl bg-[#EEF4FF] text-[#2457D6] flex items-center justify-center mb-2.5 group-hover:bg-[#2457D6] group-hover:text-white transition-colors">
                    <CategoryIcon slug={cat.slug} />
                  </div>
                  <span className="text-xs font-bold text-[#172033] leading-snug">
                    {cat.name}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* 5. Restaurants & Cafes */}
          <OfferRowSection
            title="Restaurants & Cafes"
            subtitle="Artisanal coffee bars, wood-fired kitchens, and dining experiences"
            offers={byCat('restaurants-cafes')}
            viewAllHref="/categories/restaurants-cafes"
          />

          {/* 6. Shopping & Fashion */}
          <OfferRowSection
            title="Shopping & Fashion"
            subtitle="Boutique handlooms, apparel, and lifestyle collections"
            offers={byCat('shopping-fashion')}
            viewAllHref="/categories/shopping-fashion"
          />

          {/* 7. Beauty & Wellness */}
          <OfferRowSection
            title="Beauty & Wellness"
            subtitle="Ayurvedic spas, salons, and restorative self-care"
            offers={byCat('beauty-wellness')}
            viewAllHref="/categories/beauty-wellness"
          />

          {/* 8. Fitness & Lifestyle */}
          <OfferRowSection
            title="Fitness & Lifestyle"
            subtitle="Pilates studios, strength clubs, and guided yoga passes"
            offers={byCat('fitness-lifestyle')}
            viewAllHref="/categories/fitness-lifestyle"
          />

          {/* 9. Electronics */}
          <OfferRowSection
            title="Electronics"
            subtitle="Audio gear, creator accessories, and device upgrades"
            offers={byCat('electronics')}
            viewAllHref="/categories/electronics"
          />

          {/* 10. Education */}
          <OfferRowSection
            title="Education"
            subtitle="Design bootcamps, test prep, and skill workshops"
            offers={byCat('education')}
            viewAllHref="/categories/education"
          />

          {/* 11. Events & Experiences */}
          <OfferRowSection
            title="Events & Experiences"
            subtitle="Weekend pottery circles, acoustic evenings, and heritage walks"
            offers={byCat('events-experiences')}
            viewAllHref="/categories/events-experiences"
          />

          {/* 12. Recently Added */}
          <OfferRowSection
            title="Recently Added"
            subtitle="Freshly approved promotions added to LocalHub"
            offers={recentlyAdded}
            viewAllHref="/explore?sort=newest"
          />

          {/* 13. Featured Businesses */}
          <section className="py-10 border-t border-[#E8EDF5]/70">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-[#14264B] tracking-tight">
                  Featured Businesses
                </h2>
                <p className="text-sm text-[#68748A] mt-0.5">
                  Verified local merchants across Ahmedabad &amp; Gandhinagar
                </p>
              </div>
              <Link
                href="/businesses"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#2457D6] hover:underline"
              >
                Explore directory
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {businesses.slice(0, 4).map((biz) => (
                <Link
                  key={biz.id}
                  href={`/businesses/${biz.slug}`}
                  className="group rounded-2xl border border-[#E8EDF5] bg-white p-5 hover:border-[#2457D6]/40 hover:shadow-lg transition-all flex flex-col"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="h-12 w-12 rounded-xl overflow-hidden border border-[#E8EDF5] bg-[#EEF4FF] shrink-0">
                      <img
                        src={biz.logo_url || '/banners/dining.svg'}
                        alt={biz.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {biz.is_demo && (
                        <span className="rounded-md bg-[#EEF4FF] px-2 py-0.5 text-[10px] font-bold text-[#2457D6]">
                          DEMO
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#15966B]/10 px-2 py-0.5 text-[11px] font-semibold text-[#15966B]">
                        <BadgeCheck className="h-3 w-3" />
                        Verified
                      </span>
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-[#172033] group-hover:text-[#2457D6] transition-colors">
                    {biz.name}
                  </h3>
                  <p className="text-xs text-[#68748A] mt-1 line-clamp-2">
                    {biz.description}
                  </p>

                  <div className="mt-auto pt-4 flex items-center justify-between text-xs border-t border-[#E8EDF5]">
                    <span className="inline-flex items-center gap-1 text-[#68748A]">
                      <MapPin className="h-3.5 w-3.5" />
                      {biz.locality?.name || biz.city.name}
                    </span>
                    <span className="font-bold text-[#2457D6]">
                      {biz.live_offers_count} live{' '}
                      {biz.live_offers_count === 1 ? 'offer' : 'offers'}
                    </span>
                  </div>
                </Link>
              ))}
            </div>

            {/* Partner CTA */}
            <div className="mt-10 rounded-3xl bg-[#14264B] text-white p-6 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-blue-100 mb-3">
                  <Building2 className="h-3.5 w-3.5" />
                  For Local Merchants in Gujarat
                </div>
                <h3 className="text-2xl sm:text-3xl font-bold">
                  Grow Your Footfall with LocalHub
                </h3>
                <p className="text-sm text-blue-100/85 mt-2">
                  Publish curated offers, reach customers within 5–50 km of your
                  neighbourhood, and track views and saves in real time.
                </p>
              </div>
              <Link
                href="/signup?role=business_owner"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-[#14264B] hover:bg-[#EEF4FF] transition-colors shrink-0"
              >
                Partner With LocalHub
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
