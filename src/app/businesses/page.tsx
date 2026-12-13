import Link from 'next/link';
import { BadgeCheck, MapPin, ArrowRight } from 'lucide-react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { fetchPublicBusinesses } from '@/lib/data-service';

export const dynamic = 'force-dynamic';

export default async function BusinessesDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const citySlug = typeof params.city === 'string' ? params.city : undefined;
  const businesses = await fetchPublicBusinesses({ citySlug });

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-[#14264B]">
              Verified Businesses Directory
            </h1>
            <p className="text-sm text-[#68748A] mt-1">
              Discover trusted local merchants across Ahmedabad &amp; Gandhinagar
            </p>
          </div>
          <div className="flex items-center gap-2">
            {[
              { label: 'All Cities', href: '/businesses', active: !citySlug },
              {
                label: 'Ahmedabad',
                href: '/businesses?city=ahmedabad',
                active: citySlug === 'ahmedabad',
              },
              {
                label: 'Gandhinagar',
                href: '/businesses?city=gandhinagar',
                active: citySlug === 'gandhinagar',
              },
            ].map((tab) => (
              <Link
                key={tab.label}
                href={tab.href}
                className={`rounded-xl px-4 py-2 text-xs font-bold border ${
                  tab.active
                    ? 'border-[#2457D6] bg-[#2457D6] text-white'
                    : 'border-[#E8EDF5] bg-white text-[#172033]'
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {businesses.map((biz) => (
            <Link
              key={biz.id}
              href={`/businesses/${biz.slug}`}
              className="group rounded-2xl border border-[#E8EDF5] bg-white p-6 hover:border-[#2457D6]/40 hover:shadow-lg transition-all flex flex-col"
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="h-14 w-14 rounded-2xl overflow-hidden border border-[#E8EDF5] bg-[#EEF4FF] shrink-0">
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
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#15966B]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#15966B]">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    Verified
                  </span>
                </div>
              </div>

              <h2 className="text-lg font-bold text-[#14264B] group-hover:text-[#2457D6] transition-colors">
                {biz.name}
              </h2>
              <p className="text-xs font-semibold text-[#2457D6] mt-0.5">
                {biz.category?.name || 'Local Partner'}
              </p>
              <p className="text-xs text-[#68748A] mt-2 line-clamp-2 leading-relaxed">
                {biz.description}
              </p>

              <div className="mt-auto pt-4 border-t border-[#E8EDF5] flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 text-[#68748A]">
                  <MapPin className="h-3.5 w-3.5" />
                  {biz.locality ? `${biz.locality.name}, ${biz.city.name}` : biz.city.name}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-[#2457D6]">
                  {biz.live_offers_count} live offers
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
