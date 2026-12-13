import { notFound } from 'next/navigation';
import { getAuthenticatedUser } from '@/lib/auth-server';
import {
  fetchPublicLiveOffers,
  fetchPublicOfferDetail,
} from '@/lib/data-service';
import { OfferDetailClient } from '@/components/offers/OfferDetailClient';

export const dynamic = 'force-dynamic';

export default async function OfferDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  const offer = await fetchPublicOfferDetail(slug, {
    userId: user?.id || null,
    includeInternal: false,
  });

  if (!offer) {
    notFound();
  }

  const similarOffers = (
    await fetchPublicLiveOffers({
      categorySlug: offer.category.slug,
      userId: user?.id || null,
    })
  ).filter((o) => o.id !== offer.id);

  return (
    <OfferDetailClient
      initialOffer={offer}
      similarOffers={similarOffers}
    />
  );
}
