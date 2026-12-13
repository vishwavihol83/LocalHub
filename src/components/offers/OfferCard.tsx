'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  BadgeCheck,
  Clock,
  Heart,
  MapPin,
  ArrowRight,
} from 'lucide-react';
import { useLocalHub } from '@/components/providers/LocalHubProvider';
import { formatDistance } from '@/lib/geo';
import { getDaysRemaining } from '@/lib/lifecycle';
import type { OfferView } from '@/lib/types';

interface OfferCardProps {
  offer: OfferView;
  onFavouriteChange?: (offerId: string, favourited: boolean) => void;
}

export function OfferCard({ offer, onFavouriteChange }: OfferCardProps) {
  const { user, openAuthModal, notify } = useLocalHub();
  const [favourited, setFavourited] = useState(Boolean(offer.is_favourited));
  const [toggling, setToggling] = useState(false);

  const daysLeft = getDaysRemaining(offer.end_date);
  const distanceLabel = formatDistance(offer.distance_km);

  const handleToggleFavourite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!user) {
      openAuthModal(
        'login',
        'Sign in or create a free account to save favourite offers.'
      );
      return;
    }

    if (toggling) return;
    setToggling(true);
    try {
      const res = await fetch('/api/favourites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ offer_id: offer.id }),
      });
      if (res.status === 401) {
        openAuthModal('login', 'Sign in to save favourite offers.');
        return;
      }
      const data = await res.json();
      if (res.ok) {
        setFavourited(Boolean(data.favourited));
        onFavouriteChange?.(offer.id, Boolean(data.favourited));
        notify(
          data.favourited
            ? 'Saved to your favourites!'
            : 'Removed from favourites.',
          'success'
        );
      }
    } catch {
      notify('Unable to update favourites right now.', 'error');
    } finally {
      setToggling(false);
    }
  };

  return (
    <article className="group flex flex-col rounded-2xl border border-[#E8EDF5] bg-white overflow-hidden shadow-xs hover:shadow-lg hover:border-[#2457D6]/35 transition-all duration-200">
      {/* Banner */}
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#EEF4FF]">
        <Link href={`/offers/${offer.slug}`} className="block h-full w-full">
          <img
            src={offer.banner_url || '/banners/dining.svg'}
            alt={offer.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </Link>

        {/* Top badges */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
          <span className="rounded-lg bg-[#2457D6] px-2.5 py-1 text-xs font-bold text-white shadow-sm">
            {offer.discount_label}
          </span>
          {offer.is_demo && (
            <span className="rounded-lg bg-[#14264B]/90 px-2 py-1 text-[10px] font-bold tracking-wide text-white">
              DEMO
            </span>
          )}
        </div>

        {/* Favourite button */}
        <button
          type="button"
          onClick={handleToggleFavourite}
          aria-label={favourited ? 'Remove from favourites' : 'Save to favourites'}
          className={`absolute top-3 right-3 h-9 w-9 rounded-full flex items-center justify-center shadow-sm backdrop-blur-sm transition-all ${
            favourited
              ? 'bg-[#2457D6] text-white'
              : 'bg-white/95 text-[#172033] hover:text-[#2457D6]'
          }`}
        >
          <Heart className={`h-4 w-4 ${favourited ? 'fill-current' : ''}`} />
        </button>

        {/* Expiry pill */}
        <div className="absolute bottom-2.5 left-3">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-md ${
              daysLeft <= 2
                ? 'bg-red-600/90 text-white'
                : 'bg-white/90 text-[#14264B]'
            }`}
          >
            <Clock className="h-3 w-3" />
            {daysLeft <= 0
              ? 'Ends today'
              : daysLeft === 1
              ? '1 day left'
              : `${daysLeft} days left`}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <Link
            href={`/businesses/${offer.business.slug}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2457D6] hover:underline truncate"
          >
            <span className="truncate">{offer.business.name}</span>
            <BadgeCheck className="h-3.5 w-3.5 text-[#15966B] shrink-0" />
          </Link>
          <span className="text-[11px] font-medium text-[#68748A] shrink-0">
            {offer.category.name}
          </span>
        </div>

        <Link href={`/offers/${offer.slug}`} className="block mb-2">
          <h3 className="text-sm sm:text-base font-bold text-[#172033] line-clamp-2 group-hover:text-[#2457D6] transition-colors">
            {offer.title}
          </h3>
        </Link>

        {/* Location & accurate distance */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#68748A] mb-3">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-[#68748A] shrink-0" />
            {offer.locality
              ? `${offer.locality.name}, ${offer.city.name}`
              : offer.city.name}
          </span>
          {distanceLabel && (
            <span className="font-semibold text-[#15966B]">
              • {distanceLabel}
            </span>
          )}
        </div>

        {/* Footer price + CTA */}
        <div className="mt-auto pt-3 border-t border-[#E8EDF5] flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            {offer.offer_price !== null ? (
              <>
                <span className="text-base font-bold text-[#172033]">
                  ₹{offer.offer_price.toLocaleString('en-IN')}
                </span>
                {offer.original_price !== null && (
                  <span className="text-xs text-[#68748A] line-through">
                    ₹{offer.original_price.toLocaleString('en-IN')}
                  </span>
                )}
              </>
            ) : (
              <span className="text-xs font-semibold text-[#15966B]">
                Verified Deal
              </span>
            )}
          </div>

          <Link
            href={`/offers/${offer.slug}`}
            className="inline-flex items-center gap-1 rounded-xl bg-[#EEF4FF] px-3 py-1.5 text-xs font-bold text-[#2457D6] hover:bg-[#2457D6] hover:text-white transition-colors"
          >
            View Details
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
