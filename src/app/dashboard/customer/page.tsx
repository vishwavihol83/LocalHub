'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Bell,
  Camera,
  CheckCheck,
  Clock,
  Compass,
  Flag,
  Heart,
  LayoutDashboard,
  MapPin,
  Settings,
  User as UserIcon,
} from 'lucide-react';
import {
  DashboardShell,
  type DashboardNavItem,
} from '@/components/dashboard/DashboardShell';
import { OfferCard } from '@/components/offers/OfferCard';
import { UserAvatar } from '@/components/avatar/UserAvatar';
import { AvatarPickerModal } from '@/components/avatar/AvatarPickerModal';
import { useLocalHub } from '@/components/providers/LocalHubProvider';
import type { AppNotification, OfferReport, OfferView } from '@/lib/types';

interface CustomerReportRow extends OfferReport {
  offer_title: string;
  offer_slug: string;
}

function CustomerDashboardContent() {
  const searchParams = useSearchParams();
  const { user, cities, setUserDirect, notify, setLocationState, location } =
    useLocalHub();

  const [activeTab, setActiveTab] = useState(
    searchParams.get('tab') || 'overview'
  );
  const [loading, setLoading] = useState(true);
  const [favourites, setFavourites] = useState<OfferView[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<OfferView[]>([]);
  const [reports, setReports] = useState<CustomerReportRow[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [recommended, setRecommended] = useState<OfferView[]>([]);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    const [custRes, offersRes] = await Promise.all([
      fetch('/api/dashboard/customer', { cache: 'no-store' }),
      fetch('/api/offers?sort=trending', { cache: 'no-store' }),
    ]);
    const custData = custRes.ok ? await custRes.json() : null;
    const offerData = offersRes.ok ? await offersRes.json() : null;
    return { custData, offerData };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const { custData, offerData } = await fetchDashboardData();
      if (custData) {
        setFavourites(custData.favourites || []);
        setRecentlyViewed(custData.recentlyViewed || []);
        setReports(custData.reports || []);
        setNotifications(custData.notifications || []);
      }
      if (offerData) {
        setRecommended((offerData.offers || []).slice(0, 6));
      }
    } finally {
      setLoading(false);
    }
  }, [fetchDashboardData]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetchDashboardData()
      .then(({ custData, offerData }) => {
        if (!active) return;
        if (custData) {
          setFavourites(custData.favourites || []);
          setRecentlyViewed(custData.recentlyViewed || []);
          setReports(custData.reports || []);
          setNotifications(custData.notifications || []);
        }
        if (offerData) {
          setRecommended((offerData.offers || []).slice(0, 6));
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, fetchDashboardData]);

  const markAllRead = async () => {
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mark_all: true }),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    notify('All notifications marked as read.', 'success');
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const navItems: DashboardNavItem[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: 'explore',
      label: 'Explore Offers',
      icon: <Compass className="h-4 w-4" />,
    },
    {
      id: 'favourites',
      label: 'My Favourites',
      icon: <Heart className="h-4 w-4" />,
      badge: favourites.length,
    },
    {
      id: 'recent',
      label: 'Recently Viewed',
      icon: <Clock className="h-4 w-4" />,
      badge: recentlyViewed.length,
    },
    {
      id: 'reports',
      label: 'My Reports',
      icon: <Flag className="h-4 w-4" />,
      badge: reports.length,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="h-4 w-4" />,
      badge: unreadCount,
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: <UserIcon className="h-4 w-4" />,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  return (
    <DashboardShell
      title="Customer Dashboard"
      roleLabel="Customer Account"
      allowedRoles={['customer', 'business_owner', 'admin', 'super_admin']}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {loading ? (
        <div className="rounded-2xl border border-[#E8EDF5] bg-white p-10 text-center text-sm text-[#68748A]">
          Loading your dashboard...
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="rounded-3xl bg-gradient-to-r from-[#14264B] to-[#2457D6] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {user && (
                    <UserAvatar
                      src={user.avatar_url}
                      name={user.full_name}
                      preference={user.avatar_preference}
                      size="lg"
                      className="ring-2 ring-white/40"
                    />
                  )}
                  <div>
                    <h2 className="text-xl font-bold">
                      Welcome back, {user?.full_name}
                    </h2>
                    <p className="text-xs text-blue-100 mt-0.5">
                      Discovering deals in {location.cityName} •{' '}
                      {favourites.length} saved offers
                    </p>
                  </div>
                </div>
                <Link
                  href="/explore"
                  className="rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#14264B] hover:bg-[#EEF4FF] shrink-0 text-center"
                >
                  Browse Live Offers
                </Link>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Saved Favourites', value: favourites.length },
                  { label: 'Recently Viewed', value: recentlyViewed.length },
                  { label: 'My Reports', value: reports.length },
                  { label: 'Unread Alerts', value: unreadCount },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-[#E8EDF5] bg-white p-5"
                  >
                    <p className="text-xs font-semibold text-[#68748A]">
                      {stat.label}
                    </p>
                    <p className="text-2xl font-extrabold text-[#14264B] mt-1">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-[#14264B]">
                    Your Saved Favourites
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('favourites')}
                    className="text-xs font-bold text-[#2457D6] hover:underline"
                  >
                    Manage all
                  </button>
                </div>
                {favourites.length === 0 ? (
                  <div className="rounded-2xl border border-[#E8EDF5] bg-white p-8 text-center text-sm text-[#68748A]">
                    No favourite offers saved yet. Heart any offer while browsing!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {favourites.slice(0, 3).map((offer) => (
                      <OfferCard
                        key={offer.id}
                        offer={offer}
                        onFavouriteChange={() => loadData()}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'explore' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#14264B]">
                    Explore Trending Offers
                  </h2>
                  <p className="text-xs text-[#68748A]">
                    Top verified live offers right now
                  </p>
                </div>
                <Link
                  href="/explore"
                  className="rounded-xl bg-[#2457D6] px-4 py-2 text-xs font-bold text-white"
                >
                  Open Full Filter Explorer
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {recommended.map((offer) => (
                  <OfferCard
                    key={offer.id}
                    offer={offer}
                    onFavouriteChange={() => loadData()}
                  />
                ))}
              </div>
            </div>
          )}

          {activeTab === 'favourites' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#14264B]">
                My Favourites ({favourites.length})
              </h2>
              {favourites.length === 0 ? (
                <div className="rounded-2xl border border-[#E8EDF5] bg-white p-10 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#172033]">
                    You haven&apos;t saved any offers yet.
                  </p>
                  <Link
                    href="/explore"
                    className="inline-block rounded-xl bg-[#2457D6] px-5 py-2.5 text-xs font-bold text-white"
                  >
                    Discover Deals
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {favourites.map((offer) => (
                    <OfferCard
                      key={offer.id}
                      offer={offer}
                      onFavouriteChange={() => loadData()}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'recent' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#14264B]">
                Recently Viewed Offers ({recentlyViewed.length})
              </h2>
              {recentlyViewed.length === 0 ? (
                <div className="rounded-2xl border border-[#E8EDF5] bg-white p-10 text-center text-sm text-[#68748A]">
                  Offers you open will appear here automatically.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {recentlyViewed.map((offer) => (
                    <OfferCard key={offer.id} offer={offer} />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#14264B]">
                My Offer Reports ({reports.length})
              </h2>
              {reports.length === 0 ? (
                <div className="rounded-2xl border border-[#E8EDF5] bg-white p-10 text-center text-sm text-[#68748A]">
                  No reports submitted. You can flag inaccurate deals from any
                  offer detail page.
                </div>
              ) : (
                <div className="rounded-2xl border border-[#E8EDF5] bg-white overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F7F9FC] text-xs uppercase text-[#68748A] border-b border-[#E8EDF5]">
                      <tr>
                        <th className="px-4 py-3">Offer</th>
                        <th className="px-4 py-3">Reason</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Moderator Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8EDF5]">
                      {reports.map((rep) => (
                        <tr key={rep.id}>
                          <td className="px-4 py-3 font-semibold text-[#14264B]">
                            <Link
                              href={`/offers/${rep.offer_slug}`}
                              className="hover:underline text-[#2457D6]"
                            >
                              {rep.offer_title}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#172033]">
                            {rep.reason}
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#2457D6]">
                              {rep.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#68748A]">
                            {rep.resolution_note || 'Pending review'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-[#14264B]">
                  Notifications
                </h2>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF5] bg-white px-3.5 py-2 text-xs font-semibold text-[#2457D6]"
                  >
                    <CheckCheck className="h-4 w-4" />
                    Mark All Read
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <div className="rounded-2xl border border-[#E8EDF5] bg-white p-10 text-center text-sm text-[#68748A]">
                  You&apos;re all caught up!
                </div>
              ) : (
                <div className="space-y-3">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-2xl border p-4 flex items-start justify-between gap-3 ${
                        n.is_read
                          ? 'border-[#E8EDF5] bg-white'
                          : 'border-[#2457D6]/30 bg-[#EEF4FF]/50'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-bold text-[#14264B]">
                          {n.title}
                        </p>
                        <p className="text-xs text-[#68748A] mt-1">
                          {n.message}
                        </p>
                      </div>
                      {n.link && (
                        <Link
                          href={n.link}
                          className="rounded-lg bg-white border border-[#E8EDF5] px-3 py-1.5 text-xs font-semibold text-[#2457D6] shrink-0"
                        >
                          Open
                        </Link>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && user && (
            <div className="rounded-3xl border border-[#E8EDF5] bg-white p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <UserAvatar
                    src={user.avatar_url}
                    name={user.full_name}
                    preference={user.avatar_preference}
                    size="xl"
                  />
                  <div>
                    <h2 className="text-xl font-bold text-[#14264B]">
                      {user.full_name}
                    </h2>
                    <p className="text-sm text-[#68748A]">{user.email}</p>
                    <p className="text-xs text-[#2457D6] font-semibold mt-1 capitalize">
                      Avatar: {user.avatar_type}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setAvatarModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF5] px-4 py-2 text-xs font-bold text-[#14264B] hover:bg-[#F7F9FC]"
                  >
                    <Camera className="h-4 w-4 text-[#2457D6]" />
                    Change Avatar / Photo
                  </button>
                  <Link
                    href="/profile"
                    className="rounded-xl bg-[#2457D6] px-4 py-2 text-xs font-bold text-white"
                  >
                    Open Full My Profile
                  </Link>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="rounded-3xl border border-[#E8EDF5] bg-white p-6 sm:p-8 space-y-5">
              <h2 className="text-xl font-bold text-[#14264B]">
                Discovery &amp; Account Settings
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#172033] mb-1.5">
                    Default Discovery City
                  </label>
                  <select
                    value={location.citySlug}
                    onChange={(e) => {
                      const c = cities.find((x) => x.slug === e.target.value);
                      if (c) {
                        setLocationState({
                          citySlug: c.slug,
                          cityName: c.name,
                          localitySlug: null,
                          localityName: null,
                          lat: c.latitude,
                          lng: c.longitude,
                        });
                        notify(`Default city set to ${c.name}`, 'success');
                      }
                    }}
                    className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm"
                  >
                    {cities.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}, {c.state}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172033] mb-1.5">
                    Default Radius
                  </label>
                  <select
                    value={location.radiusKm}
                    onChange={(e) => {
                      setLocationState({
                        radiusKm: Number(e.target.value) as 5 | 10 | 15 | 25 | 50,
                      });
                      notify('Discovery radius updated.', 'success');
                    }}
                    className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm"
                  >
                    {[5, 10, 15, 25, 50].map((r) => (
                      <option key={r} value={r}>
                        {r} km
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pt-3 border-t border-[#E8EDF5] flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-[#68748A]">
                  <MapPin className="h-4 w-4 text-[#2457D6]" />
                  <span>
                    Personal info, password, and photo uploads are managed in My Profile.
                  </span>
                </div>
                <Link
                  href="/profile"
                  className="text-xs font-bold text-[#2457D6] hover:underline"
                >
                  Go to My Profile
                </Link>
              </div>
            </div>
          )}
        </>
      )}

      {user && (
        <AvatarPickerModal
          isOpen={avatarModalOpen}
          user={user}
          onClose={() => setAvatarModalOpen(false)}
          onUpdated={(updated) => {
            setUserDirect(updated);
            notify('Avatar updated!', 'success');
          }}
        />
      )}
    </DashboardShell>
  );
}

export default function CustomerDashboardPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading Customer Dashboard...</div>}>
      <CustomerDashboardContent />
    </Suspense>
  );
}
