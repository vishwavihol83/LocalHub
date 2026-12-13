'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Flag,
  Heart,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { OfferCard } from '@/components/offers/OfferCard';
import { useLocalHub } from '@/components/providers/LocalHubProvider';
import { formatDistance } from '@/lib/geo';
import type { OfferView } from '@/lib/types';

interface OfferDetailClientProps {
  initialOffer: OfferView;
  similarOffers: OfferView[];
}

export function OfferDetailClient({
  initialOffer,
  similarOffers,
}: OfferDetailClientProps) {
  const { user, openAuthModal, notify, location } = useLocalHub();
  const [offer, setOffer] = useState<OfferView>(initialOffer);
  const [favourited, setFavourited] = useState(Boolean(initialOffer.is_favourited));
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Incorrect discount or price');
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams();
    if (location.lat !== null && location.lng !== null) {
      params.set('lat', String(location.lat));
      params.set('lng', String(location.lng));
    }
    fetch(`/api/offers/${initialOffer.slug}?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.offer) {
          setOffer(data.offer);
          setFavourited(Boolean(data.offer.is_favourited));
        }
      })
      .catch(() => {});
  }, [initialOffer.slug, location.lat, location.lng, user?.id]);

  const handleToggleFavourite = async () => {
    if (!user) {
      openAuthModal('login', 'Sign in to save this offer to your favourites.');
      return;
    }
    const res = await fetch('/api/favourites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ offer_id: offer.id }),
    });
    const data = await res.json();
    if (res.ok) {
      setFavourited(Boolean(data.favourited));
      notify(
        data.favourited ? 'Saved to favourites!' : 'Removed from favourites.',
        'success'
      );
    }
  };

  const handleOpenReport = () => {
    if (!user) {
      openAuthModal('login', 'Please sign in to submit an offer report.');
      return;
    }
    setReportOpen(true);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReport(true);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          offer_id: offer.id,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      if (res.ok) {
        notify('Thank you. Your report has been sent to our moderation team.', 'success');
        setReportOpen(false);
        setReportDetails('');
      } else {
        const data = await res.json();
        notify(data.error || 'Could not submit report.', 'error');
      }
    } catch {
      notify('Network error while submitting report.', 'error');
    } finally {
      setSubmittingReport(false);
    }
  };

  const statusBadge =
    offer.lifecycle_status === 'ACTIVE'
      ? { label: 'ACTIVE', cls: 'bg-[#15966B] text-white' }
      : offer.lifecycle_status === 'UPCOMING'
      ? { label: 'UPCOMING', cls: 'bg-[#2457D6] text-white' }
      : { label: 'EXPIRED', cls: 'bg-slate-700 text-white' };

  const directionsUrl =
    offer.business.latitude !== null && offer.business.longitude !== null
      ? `https://www.google.com/maps/search/?api=1&query=${offer.business.latitude},${offer.business.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          `${offer.business.name}, ${offer.business.address_line}`
        )}`;

  const distanceLabel = formatDistance(offer.distance_km);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <SiteHeader />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-8">
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#68748A] hover:text-[#2457D6] mb-5"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Explore Offers
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          {/* Left Main Content */}
          <div className="lg:col-span-8 space-y-6">
            <div className="rounded-3xl border border-[#E8EDF5] bg-white overflow-hidden shadow-xs">
              <div className="relative aspect-[16/9] bg-[#EEF4FF]">
                <img
                  src={offer.banner_url || '/banners/dining.svg'}
                  alt={offer.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold shadow-sm ${statusBadge.cls}`}
                  >
                    {statusBadge.label}
                  </span>
                  <span className="rounded-full bg-[#2457D6] px-3 py-1 text-xs font-bold text-white shadow-sm">
                    {offer.discount_label}
                  </span>
                  {offer.is_demo && (
                    <span className="rounded-full bg-[#14264B]/90 px-3 py-1 text-xs font-bold text-white">
                      DEMO
                    </span>
                  )}
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#2457D6]">
                    <Link
                      href={`/categories/${offer.category.slug}`}
                      className="rounded-lg bg-[#EEF4FF] px-2.5 py-1 hover:bg-[#2457D6] hover:text-white transition-colors"
                    >
                      {offer.category.name}
                    </Link>
                    <span className="text-[#68748A]">•</span>
                    <span className="text-[#68748A]">
                      {offer.locality
                        ? `${offer.locality.name}, ${offer.city.name}`
                        : offer.city.name}
                    </span>
                    {distanceLabel && (
                      <span className="text-[#15966B] font-bold">
                        • {distanceLabel}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleFavourite}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                        favourited
                          ? 'border-[#2457D6] bg-[#2457D6] text-white'
                          : 'border-[#E8EDF5] bg-white text-[#172033] hover:bg-[#F7F9FC]'
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${favourited ? 'fill-current' : ''}`}
                      />
                      {favourited ? 'Saved' : 'Favourite'}
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenReport}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF5] bg-white px-3 py-2 text-xs font-semibold text-[#68748A] hover:text-red-600 hover:border-red-200"
                    >
                      <Flag className="h-3.5 w-3.5" />
                      Report
                    </button>
                  </div>
                </div>

                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#14264B] leading-tight">
                  {offer.title}
                </h1>

                {offer.lifecycle_status === 'EXPIRED' && (
                  <div className="rounded-xl bg-slate-100 border border-slate-200 px-4 py-3 text-sm text-slate-700 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-slate-600 shrink-0" />
                    <span>
                      This offer has expired and is no longer redeemable in stores.
                    </span>
                  </div>
                )}

                {offer.lifecycle_status === 'UPCOMING' && (
                  <div className="rounded-xl bg-[#EEF4FF] border border-[#2457D6]/20 px-4 py-3 text-sm text-[#14264B] flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-[#2457D6] shrink-0" />
                    <span>
                      Upcoming offer! Starts on{' '}
                      {new Date(offer.start_date).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                      . Save to favourites to be ready when it goes live.
                    </span>
                  </div>
                )}

                {/* Pricing Highlight */}
                <div className="rounded-2xl bg-[#F7F9FC] border border-[#E8EDF5] p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#68748A]">
                      Offer Benefit
                    </span>
                    <div className="flex items-baseline gap-3 mt-1">
                      <span className="text-2xl font-extrabold text-[#2457D6]">
                        {offer.discount_label}
                      </span>
                      {offer.offer_price !== null && (
                        <span className="text-xl font-bold text-[#172033]">
                          ₹{offer.offer_price.toLocaleString('en-IN')}
                        </span>
                      )}
                      {offer.original_price !== null && (
                        <span className="text-sm text-[#68748A] line-through">
                          ₹{offer.original_price.toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-[#68748A] space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#2457D6]" />
                      <span>
                        Valid:{' '}
                        <strong className="text-[#172033]">
                          {new Date(offer.start_date).toLocaleDateString('en-IN')} –{' '}
                          {new Date(offer.end_date).toLocaleDateString('en-IN')}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#15966B]" />
                      <span>Approved by LocalHub Moderation</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h2 className="text-base font-bold text-[#14264B] mb-2">
                    About This Offer
                  </h2>
                  <p className="text-sm text-[#172033] leading-relaxed whitespace-pre-line">
                    {offer.description}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div className="rounded-2xl border border-[#E8EDF5] p-4">
                    <h3 className="text-sm font-bold text-[#14264B] mb-2 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#15966B]" />
                      How to Redeem
                    </h3>
                    <p className="text-xs text-[#68748A] leading-relaxed">
                      {offer.redemption_instructions}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#E8EDF5] p-4">
                    <h3 className="text-sm font-bold text-[#14264B] mb-2">
                      Terms &amp; Conditions
                    </h3>
                    <p className="text-xs text-[#68748A] leading-relaxed">
                      {offer.terms}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Sidebar: Business Card */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="rounded-3xl border border-[#E8EDF5] bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-start gap-3">
                <div className="h-14 w-14 rounded-2xl overflow-hidden border border-[#E8EDF5] bg-[#EEF4FF] shrink-0">
                  <img
                    src={offer.business.logo_url || '/banners/dining.svg'}
                    alt={offer.business.name}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1 rounded-full bg-[#15966B]/10 px-2 py-0.5 text-[10px] font-bold text-[#15966B] mb-1">
                    <BadgeCheck className="h-3 w-3" />
                    Verified Local Business
                  </div>
                  <h2 className="text-lg font-bold text-[#14264B]">
                    {offer.business.name}
                  </h2>
                </div>
              </div>

              <p className="text-xs text-[#68748A] leading-relaxed">
                {offer.business.description}
              </p>

              <div className="space-y-2.5 pt-2 border-t border-[#E8EDF5] text-xs text-[#172033]">
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-[#2457D6] shrink-0 mt-0.5" />
                  <span>{offer.business.address_line}</span>
                </div>
                {offer.business.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-[#2457D6] shrink-0" />
                    <a
                      href={`tel:${offer.business.phone}`}
                      className="font-semibold hover:underline"
                    >
                      {offer.business.phone}
                    </a>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 pt-2">
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2457D6] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#1D47B5] transition-colors"
                >
                  <ExternalLink className="h-4 w-4" />
                  Get Directions
                </a>
                <Link
                  href={`/businesses/${offer.business.slug}`}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E8EDF5] bg-[#F7F9FC] px-4 py-2.5 text-sm font-semibold text-[#14264B] hover:bg-[#EEF4FF] transition-colors"
                >
                  <Store className="h-4 w-4 text-[#2457D6]" />
                  View Business Profile
                </Link>
              </div>
            </div>
          </aside>
        </div>

        {/* Similar Offers */}
        {similarOffers.length > 0 && (
          <section className="mt-12 pt-8 border-t border-[#E8EDF5]">
            <h2 className="text-xl font-bold text-[#14264B] mb-5">
              Similar Offers Nearby
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {similarOffers.slice(0, 4).map((item) => (
                <OfferCard key={item.id} offer={item} />
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Report Modal */}
      {reportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14264B]/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#E8EDF5] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8EDF5]">
              <h3 className="text-base font-bold text-[#14264B]">
                Report Incorrect Offer
              </h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="p-1 text-[#68748A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitReport} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#172033] mb-1.5">
                  Reason
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full rounded-xl border border-[#E8EDF5] px-3 py-2 text-sm"
                >
                  <option value="Incorrect discount or price">
                    Incorrect discount or price
                  </option>
                  <option value="Business refused redemption">
                    Business refused redemption
                  </option>
                  <option value="Wrong location or contact info">
                    Wrong location or contact info
                  </option>
                  <option value="Expired or misleading terms">
                    Expired or misleading terms
                  </option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#172033] mb-1.5">
                  Additional Details
                </label>
                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Share what happened so our team can verify..."
                  className="w-full rounded-xl border border-[#E8EDF5] p-3 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="rounded-xl border border-[#E8EDF5] px-4 py-2 text-sm font-semibold text-[#68748A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2457D6] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D47B5]"
                >
                  {submittingReport && <Loader2 className="h-4 w-4 animate-spin" />}
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  );
}
