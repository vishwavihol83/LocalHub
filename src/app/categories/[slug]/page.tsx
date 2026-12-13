import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { OfferCard } from '@/components/offers/OfferCard';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { fetchPublicLiveOffers, getLocationsData } from '@/lib/data-service';

export const dynamic = 'force-dynamic';

export default async function CategoryDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const locData = await getLocationsData(false);
  const category = locData.categories.find((c) => c.slug === slug);
  if (!category) {
    notFound();
  }

  const user = await getAuthenticatedUser();
  const offers = await fetchPublicLiveOffers({
    categorySlug: category.slug,
    userId: user?.id || null,
  });

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <Link
          href="/categories"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#68748A] hover:text-[#2457D6] mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          All Categories
        </Link>

        <div className="rounded-3xl bg-[#14264B] text-white p-6 sm:p-8 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-blue-100 mb-2">
              Category Spotlight
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              {category.name}
            </h1>
            {category.description && (
              <p className="text-sm text-blue-100/85 mt-1.5 max-w-2xl">
                {category.description}
              </p>
            )}
          </div>
          <Link
            href={`/explore?category=${category.slug}`}
            className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-[#14264B] hover:bg-[#EEF4FF] shrink-0"
          >
            Filter in Explore
          </Link>
        </div>

        {offers.length === 0 ? (
          <div className="rounded-2xl border border-[#E8EDF5] bg-white p-12 text-center">
            <p className="text-base font-bold text-[#14264B]">
              No live offers in {category.name} right now
            </p>
            <p className="text-sm text-[#68748A] mt-1">
              Check back soon or explore other categories.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {offers.map((offer) => (
              <OfferCard key={offer.id} offer={offer} />
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
