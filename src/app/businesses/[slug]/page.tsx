import { notFound } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  BadgeCheck,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { OfferCard } from '@/components/offers/OfferCard';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { fetchPublicBusinessDetail } from '@/lib/data-service';

export const dynamic = 'force-dynamic';

export default async function BusinessProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getAuthenticatedUser();
  const detail = await fetchPublicBusinessDetail(slug, { userId: user?.id || null });

  if (!detail) {
    notFound();
  }

  const { business, offers } = detail;
  const liveOffers = offers.filter((o) => o.lifecycle_status === 'ACTIVE');
  const directionsUrl =
    business.latitude !== null && business.longitude !== null
      ? `https://www.google.com/maps/search/?api=1&query=${business.latitude},${business.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${business.name}, ${business.address_line}`
        )}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        <Link
          href="/businesses"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#68748A] hover:text-[#2457D6] mb-5"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Businesses Directory
        </Link>

        <div className="rounded-3xl border border-[#E8EDF5] bg-white p-6 sm:p-8 shadow-xs mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="h-20 w-20 rounded-2xl overflow-hidden border border-[#E8EDF5] bg-[#EEF4FF] shrink-0">
                <img
                  src={business.logo_url || '/banners/dining.svg'}
                  alt={business.name}
                  className="h-full w-full object-cover"
                />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#15966B]/10 px-2.5 py-0.5 text-xs font-bold text-[#15966B]">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    Verified Business
                  </span>
                  {business.category && (
                    <span className="rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-xs font-semibold text-[#2457D6]">
                      {business.category.name}
                    </span>
                  )}
                  {business.is_demo && (
                    <span className="rounded-full bg-[#14264B] px-2.5 py-0.5 text-[10px] font-bold text-white">
                      DEMO
                    </span>
                  )}
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#14264B]">
                  {business.name}
                </h1>
                <p className="text-sm text-[#68748A] mt-1 max-w-2xl">
                  {business.description}
                </p>
              </div>
            </div>

            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2457D6] px-5 py-3 text-sm font-bold text-white hover:bg-[#1D47B5] shrink-0"
            >
              <ExternalLink className="h-4 w-4" />
              Get Directions
            </a>
          </div>

          <div className="mt-6 pt-5 border-t border-[#E8EDF5] flex flex-wrap gap-6 text-xs text-[#172033]">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#2457D6]" />
              <span>{business.address_line}</span>
            </div>
            {business.phone && (
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-[#2457D6]" />
                <span>{business.phone}</span>
              </div>
            )}
            {business.email && (
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#2457D6]" />
                <span>{business.email}</span>
              </div>
            )}
          </div>
        </div>

        <h2 className="text-xl font-bold text-[#14264B] mb-5">
          Live Offers from {business.name} ({liveOffers.length})
        </h2>

        {liveOffers.length === 0 ? (
          <div className="rounded-2xl border border-[#E8EDF5] bg-white p-10 text-center text-sm text-[#68748A]">
            No active offers published right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {liveOffers.map((offer) => (
              <OfferCard key={offer.id} offer={offer} />
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
