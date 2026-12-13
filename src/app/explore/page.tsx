import { Suspense } from 'react';
import { queryPublicLiveOffers } from '@/lib/store';
import { ExploreOffersClient } from '@/components/explore/ExploreOffersClient';

export const dynamic = 'force-dynamic';

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const initialOffers = queryPublicLiveOffers({
    citySlug: typeof params.city === 'string' ? params.city : undefined,
    localitySlug: typeof params.locality === 'string' ? params.locality : undefined,
    categorySlug: typeof params.category === 'string' ? params.category : undefined,
    search: typeof params.q === 'string' ? params.q : undefined,
    sort:
      typeof params.sort === 'string'
        ? (params.sort as
            | 'trending'
            | 'newest'
            | 'nearest'
            | 'highest_discount'
            | 'ending_soon')
        : 'trending',
  });

  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-[#68748A]">Loading Explore Offers...</div>}>
      <ExploreOffersClient initialOffers={initialOffers} />
    </Suspense>
  );
}
