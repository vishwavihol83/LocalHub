import { notFound } from 'next/navigation';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { getPublicOfferDetail, queryPublicLiveOffers } from '@/lib/store';
import { OfferDetailClient } from '@/components/offers/OfferDetailClient';

export const dynamic = 'force-dynamic';

export default async function OfferDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  const offer = getPublicOfferDetail(slug, {
    userId: user?.id || null,
    includeInternal: false,
  });

  if (!offer) {
    notFound();
  }

  const similarOffers = queryPublicLiveOffers({
    categorySlug: offer.category.slug,
    userId: user?.id || null,
  }).filter((o) => o.id !== offer.id);

  return (
    <OfferDetailClient
      initialOffer={offer}
      similarOffers={similarOffers}
    />
  );
}
