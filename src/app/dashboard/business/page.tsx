'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  Heart,
  Hourglass,
  LayoutDashboard,
  ListChecks,
  Loader2,
  PlusCircle,
  Search,
  Settings,
  XCircle,
} from 'lucide-react';
import {
  DashboardShell,
  type DashboardNavItem,
} from '@/components/dashboard/DashboardShell';
import { useLocalHub } from '@/components/providers/LocalHubProvider';
import type {
  AppNotification,
  BusinessView,
  Category,
  City,
  DiscountType,
  Locality,
  OfferView,
} from '@/lib/types';

const BANNER_OPTIONS = [
  { label: 'Dining & Cafes Banner', url: '/banners/dining.svg' },
  { label: 'Shopping & Fashion Banner', url: '/banners/fashion.svg' },
  { label: 'Beauty & Wellness Banner', url: '/banners/beauty.svg' },
  { label: 'Fitness & Lifestyle Banner', url: '/banners/fitness.svg' },
  { label: 'Electronics Banner', url: '/banners/electronics.svg' },
  { label: 'Education Banner', url: '/banners/education.svg' },
  { label: 'Events & Experiences Banner', url: '/banners/events.svg' },
  { label: 'Home & Services Banner', url: '/banners/home.svg' },
];

function BusinessDashboardContent() {
  const searchParams = useSearchParams();
  const { user, notify } = useLocalHub();
  const [activeTab, setActiveTab] = useState(
    searchParams.get('tab') || 'overview'
  );
  const [loading, setLoading] = useState(true);
  const [businesses, setBusinesses] = useState<BusinessView[]>([]);
  const [offers, setOffers] = useState<OfferView[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [localities, setLocalities] = useState<Locality[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');

  // Offer form state
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [businessId, setBusinessId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [discountType, setDiscountType] = useState<DiscountType>('percentage');
  const [discountValue, setDiscountValue] = useState('25');
  const [originalPrice, setOriginalPrice] = useState('');
  const [offerPrice, setOfferPrice] = useState('');
  const [bannerUrl, setBannerUrl] = useState('/banners/dining.svg');
  const [startDate, setStartDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().slice(0, 10);
  });
  const [terms, setTerms] = useState(
    'Valid for dine-in and in-store visits. Prior booking recommended on weekends.'
  );
  const [redemption, setRedemption] = useState(
    'Show your LocalHub offer pass at the counter before billing.'
  );
  const [submittingOffer, setSubmittingOffer] = useState(false);

  // Business profile form state
  const [bizFormId, setBizFormId] = useState<string | null>(null);
  const [bizName, setBizName] = useState('');
  const [bizDesc, setBizDesc] = useState('');
  const [bizCityId, setBizCityId] = useState('');
  const [bizLocId, setBizLocId] = useState('');
  const [bizCatId, setBizCatId] = useState('');
  const [bizAddress, setBizAddress] = useState('');
  const [bizPhone, setBizPhone] = useState('');
  const [bizEmail, setBizEmail] = useState('');
  const [savingBiz, setSavingBiz] = useState(false);

  const applyBusinessPayload = useCallback(
    (d: {
      businesses?: BusinessView[];
      offers?: OfferView[];
      notifications?: AppNotification[];
      cities?: City[];
      localities?: Locality[];
      categories?: Category[];
    }) => {
      const bizList: BusinessView[] = d.businesses || [];
      setBusinesses(bizList);
      setOffers(d.offers || []);
      setNotifications(d.notifications || []);
      setCities(d.cities || []);
      setLocalities(d.localities || []);
      setCategories(d.categories || []);

      if (bizList.length > 0) {
        const primary = bizList[0];
        setBusinessId((prev) => prev || primary.id);
        setBizFormId(primary.id);
        setBizName(primary.name);
        setBizDesc(primary.description);
        setBizCityId(primary.city_id);
        setBizLocId(primary.locality_id || '');
        setBizCatId(primary.category_id || '');
        setBizAddress(primary.address_line);
        setBizPhone(primary.phone || '');
        setBizEmail(primary.email || '');
      } else if (d.cities && d.cities.length > 0) {
        setBizCityId(d.cities[0].id);
      }
      if (d.categories && d.categories.length > 0) {
        setCategoryId((prev) => prev || d.categories![0].id);
        setBizCatId((prev) => prev || d.categories![0].id);
      }
    },
    []
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/dashboard/business', { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        applyBusinessPayload(d);
      }
    } finally {
      setLoading(false);
    }
  }, [applyBusinessPayload]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    fetch('/api/dashboard/business', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!active) return;
        if (d) applyBusinessPayload(d);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user, applyBusinessPayload]);

  const handleSubmitOffer = async (asDraft = false) => {
    setSubmittingOffer(true);
    try {
      const endpoint = editingOfferId
        ? `/api/offers/${editingOfferId}`
        : '/api/offers';
      const method = editingOfferId ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_id: businessId,
          title,
          description,
          category_id: categoryId,
          discount_type: discountType,
          discount_value: Number(discountValue || 0),
          original_price: originalPrice ? Number(originalPrice) : null,
          offer_price: offerPrice ? Number(offerPrice) : null,
          banner_url: bannerUrl,
          start_date: startDate,
          end_date: endDate,
          terms,
          redemption_instructions: redemption,
          save_as_draft: asDraft,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not submit offer.', 'error');
      } else {
        notify(
          asDraft
            ? 'Offer saved as draft.'
            : 'Offer submitted to Admin Approval Queue (PENDING).',
          'success'
        );
        setEditingOfferId(null);
        setTitle('');
        setDescription('');
        setOriginalPrice('');
        setOfferPrice('');
        await loadData();
        setActiveTab(asDraft ? 'manage' : 'pending');
      }
    } catch {
      notify('Network error while submitting offer.', 'error');
    } finally {
      setSubmittingOffer(false);
    }
  };

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBiz(true);
    try {
      const res = await fetch('/api/businesses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: bizFormId,
          name: bizName,
          description: bizDesc,
          city_id: bizCityId,
          locality_id: bizLocId || null,
          category_id: bizCatId || null,
          address_line: bizAddress,
          phone: bizPhone,
          email: bizEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not save business.', 'error');
      } else {
        notify('Business profile saved!', 'success');
        await loadData();
      }
    } catch {
      notify('Network error.', 'error');
    } finally {
      setSavingBiz(false);
    }
  };

  const startEditOffer = (o: OfferView) => {
    setEditingOfferId(o.id);
    setBusinessId(o.business_id);
    setTitle(o.title);
    setDescription(o.description);
    setCategoryId(o.category_id);
    setDiscountType(o.discount_type);
    setDiscountValue(String(o.discount_value));
    setOriginalPrice(o.original_price !== null ? String(o.original_price) : '');
    setOfferPrice(o.offer_price !== null ? String(o.offer_price) : '');
    setBannerUrl(o.banner_url || '/banners/dining.svg');
    setStartDate(o.start_date.slice(0, 10));
    setEndDate(o.end_date.slice(0, 10));
    setTerms(o.terms);
    setRedemption(o.redemption_instructions);
    setActiveTab('add-offer');
  };

  const pendingOffers = offers.filter((o) => o.lifecycle_status === 'PENDING');
  const approvedOffers = offers.filter(
    (o) =>
      o.lifecycle_status === 'ACTIVE' || o.lifecycle_status === 'UPCOMING'
  );
  const rejectedOffers = offers.filter(
    (o) => o.lifecycle_status === 'REJECTED'
  );
  const expiredOffers = offers.filter((o) => o.lifecycle_status === 'EXPIRED');

  const totalViews = offers.reduce((acc, o) => acc + o.views_count, 0);
  const totalSaves = offers.reduce((acc, o) => acc + o.favourites_count, 0);
  const unreadNotifs = notifications.filter((n) => !n.is_read).length;

  const navItems: DashboardNavItem[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: 'business-profile',
      label: 'Business Profile',
      icon: <Building2 className="h-4 w-4" />,
    },
    {
      id: 'add-offer',
      label: editingOfferId ? 'Edit Offer' : 'Add Offer',
      icon: <PlusCircle className="h-4 w-4" />,
    },
    {
      id: 'manage',
      label: 'Manage Offers',
      icon: <ListChecks className="h-4 w-4" />,
      badge: offers.length,
    },
    {
      id: 'pending',
      label: 'Pending Offers',
      icon: <Hourglass className="h-4 w-4" />,
      badge: pendingOffers.length,
    },
    {
      id: 'approved',
      label: 'Approved Offers',
      icon: <CheckCircle2 className="h-4 w-4" />,
      badge: approvedOffers.length,
    },
    {
      id: 'rejected',
      label: 'Rejected Offers',
      icon: <XCircle className="h-4 w-4" />,
      badge: rejectedOffers.length,
    },
    {
      id: 'expired',
      label: 'Expired Offers',
      icon: <Clock className="h-4 w-4" />,
      badge: expiredOffers.length,
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="h-4 w-4" />,
      badge: unreadNotifs,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  const renderOffersTable = (list: OfferView[], emptyText: string) => {
    const filtered = list.filter(
      (o) =>
        !search.trim() ||
        o.title.toLowerCase().includes(search.trim().toLowerCase()) ||
        o.business.name.toLowerCase().includes(search.trim().toLowerCase())
    );

    if (filtered.length === 0) {
      return (
        <div className="rounded-2xl border border-[#E8EDF5] bg-white p-10 text-center text-sm text-[#68748A]">
          {emptyText}
        </div>
      );
    }

    return (
      <div className="rounded-2xl border border-[#E8EDF5] bg-white overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F7F9FC] text-xs uppercase text-[#68748A] border-b border-[#E8EDF5]">
            <tr>
              <th className="px-4 py-3">Offer</th>
              <th className="px-4 py-3">Business</th>
              <th className="px-4 py-3">Discount</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Validity</th>
              <th className="px-4 py-3">Views / Saves</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8EDF5]">
            {filtered.map((o) => (
              <tr key={o.id} className="hover:bg-[#F7F9FC]/60">
                <td className="px-4 py-3 font-semibold text-[#14264B] max-w-xs">
                  <div className="truncate">{o.title}</div>
                  {o.rejection_reason && (
                    <p className="text-[11px] font-normal text-red-600 mt-0.5">
                      Reason: {o.rejection_reason}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-[#68748A]">
                  {o.business.name}
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-md bg-[#EEF4FF] px-2 py-0.5 text-xs font-bold text-[#2457D6]">
                    {o.discount_label}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      o.lifecycle_status === 'ACTIVE'
                        ? 'bg-[#15966B]/15 text-[#15966B]'
                        : o.lifecycle_status === 'PENDING'
                        ? 'bg-amber-100 text-amber-800'
                        : o.lifecycle_status === 'REJECTED'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {o.lifecycle_status}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-[#68748A]">
                  {new Date(o.start_date).toLocaleDateString('en-IN')} –{' '}
                  {new Date(o.end_date).toLocaleDateString('en-IN')}
                </td>
                <td className="px-4 py-3 text-xs text-[#172033]">
                  {o.views_count} / {o.favourites_count}
                </td>
                <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                  {(o.lifecycle_status === 'ACTIVE' ||
                    o.lifecycle_status === 'UPCOMING') && (
                    <Link
                      href={`/offers/${o.slug}`}
                      className="text-xs font-semibold text-[#2457D6] hover:underline"
                    >
                      View Live
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => startEditOffer(o)}
                    className="rounded-lg border border-[#E8EDF5] px-2.5 py-1 text-xs font-semibold text-[#14264B] hover:bg-[#EEF4FF]"
                  >
                    {o.lifecycle_status === 'REJECTED' ? 'Fix & Resubmit' : 'Edit'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <DashboardShell
      title="Business Owner Portal"
      roleLabel="Business Owner"
      allowedRoles={['business_owner', 'admin', 'super_admin']}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {loading ? (
        <div className="rounded-2xl border border-[#E8EDF5] bg-white p-10 text-center text-sm text-[#68748A]">
          Loading Business Portal...
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: 'Live & Upcoming Offers',
                    value: approvedOffers.length,
                    icon: <CheckCircle2 className="h-4 w-4 text-[#15966B]" />,
                  },
                  {
                    label: 'Pending Approval',
                    value: pendingOffers.length,
                    icon: <Hourglass className="h-4 w-4 text-amber-600" />,
                  },
                  {
                    label: 'Total Offer Views',
                    value: totalViews,
                    icon: <Eye className="h-4 w-4 text-[#2457D6]" />,
                  },
                  {
                    label: 'Customer Favourites',
                    value: totalSaves,
                    icon: <Heart className="h-4 w-4 text-[#2457D6]" />,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-2xl border border-[#E8EDF5] bg-white p-5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#68748A]">
                        {kpi.label}
                      </span>
                      {kpi.icon}
                    </div>
                    <p className="text-2xl font-extrabold text-[#14264B] mt-2">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[#E8EDF5] bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-[#14264B]">
                    Submit a New Local Promotion
                  </h2>
                  <p className="text-xs text-[#68748A] mt-0.5">
                    Submitted offers enter the Admin Approval Queue (PENDING) to
                    maintain marketplace trust.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingOfferId(null);
                    setActiveTab('add-offer');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#2457D6] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1D47B5] shrink-0"
                >
                  <PlusCircle className="h-4 w-4" />
                  Create Offer
                </button>
              </div>

              <div>
                <h3 className="text-base font-bold text-[#14264B] mb-3">
                  Recent Offers
                </h3>
                {renderOffersTable(
                  offers.slice(0, 6),
                  'No offers created yet.'
                )}
              </div>
            </div>
          )}

          {activeTab === 'business-profile' && (
            <div className="rounded-3xl border border-[#E8EDF5] bg-white p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#14264B]">
                    Business Profile
                  </h2>
                  <p className="text-xs text-[#68748A]">
                    Manage your store information shown to customers
                  </p>
                </div>
                {businesses[0] && (
                  <span className="rounded-full bg-[#EEF4FF] px-3 py-1 text-xs font-bold uppercase text-[#2457D6]">
                    Status: {businesses[0].verification_status}
                  </span>
                )}
              </div>

              <form onSubmit={handleSaveBusiness} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#172033] mb-1">
                      Business Name
                    </label>
                    <input
                      type="text"
                      required
                      value={bizName}
                      onChange={(e) => setBizName(e.target.value)}
                      className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172033] mb-1">
                      Category
                    </label>
                    <select
                      value={bizCatId}
                      onChange={(e) => setBizCatId(e.target.value)}
                      className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3.5 py-2.5 text-sm"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#172033] mb-1">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={bizDesc}
                    onChange={(e) => setBizDesc(e.target.value)}
                    className="w-full rounded-xl border border-[#E8EDF5] p-3 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#172033] mb-1">
                      City
                    </label>
                    <select
                      value={bizCityId}
                      onChange={(e) => {
                        setBizCityId(e.target.value);
                        setBizLocId('');
                      }}
                      className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3.5 py-2.5 text-sm"
                    >
                      {cities.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}, {c.state}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172033] mb-1">
                      Locality
                    </label>
                    <select
                      value={bizLocId}
                      onChange={(e) => setBizLocId(e.target.value)}
                      className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3.5 py-2.5 text-sm"
                    >
                      <option value="">Select Area</option>
                      {localities
                        .filter((l) => l.city_id === bizCityId)
                        .map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-semibold text-[#172033] mb-1">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={bizPhone}
                      onChange={(e) => setBizPhone(e.target.value)}
                      className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#172033] mb-1">
                      Full Store Address
                    </label>
                    <input
                      type="text"
                      required
                      value={bizAddress}
                      onChange={(e) => setBizAddress(e.target.value)}
                      className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingBiz}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#2457D6] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#1D47B5]"
                  >
                    {savingBiz && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save Business Profile
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'add-offer' && (
            <div className="rounded-3xl border border-[#E8EDF5] bg-white p-6 sm:p-8 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#14264B]">
                    {editingOfferId ? 'Edit & Resubmit Offer' : 'Submit New Offer'}
                  </h2>
                  <p className="text-xs text-[#68748A] mt-0.5">
                    Every submission enters the Admin approval queue as PENDING.
                    Business owners cannot publish directly.
                  </p>
                </div>
                {editingOfferId && (
                  <button
                    type="button"
                    onClick={() => setEditingOfferId(null)}
                    className="text-xs font-semibold text-[#68748A] underline"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              {businesses.length === 0 ? (
                <div className="rounded-2xl bg-[#EEF4FF] p-5 text-sm text-[#14264B] flex items-center gap-3">
                  <AlertCircle className="h-5 w-5 text-[#2457D6]" />
                  <span>
                    Please create your Business Profile first before submitting an
                    offer.
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('business-profile')}
                    className="ml-auto rounded-lg bg-[#2457D6] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Setup Business
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSubmitOffer(false);
                  }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#172033] mb-1">
                        Business Outlet
                      </label>
                      <select
                        value={businessId}
                        onChange={(e) => setBusinessId(e.target.value)}
                        className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3.5 py-2.5 text-sm"
                      >
                        {businesses.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} ({b.verification_status})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#172033] mb-1">
                        Category
                      </label>
                      <select
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3.5 py-2.5 text-sm"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#172033] mb-1">
                      Offer Title
                    </label>
                    <input
                      type="text"
                      required
                      minLength={5}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., 30% Off Signature Brunch Platter"
                      className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#172033] mb-1">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      required
                      minLength={20}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe what customers get, exclusions, and highlights..."
                      className="w-full rounded-xl border border-[#E8EDF5] p-3 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#172033] mb-1">
                        Discount Type
                      </label>
                      <select
                        value={discountType}
                        onChange={(e) =>
                          setDiscountType(e.target.value as DiscountType)
                        }
                        className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3 py-2.5 text-sm"
                      >
                        <option value="percentage">Percentage (%)</option>
                        <option value="flat">Flat Amount (₹)</option>
                        <option value="bogo">Buy 1 Get 1</option>
                        <option value="bundle">Combo Bundle</option>
                        <option value="freebie">Free Gift</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#172033] mb-1">
                        Discount Value
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={discountValue}
                        onChange={(e) => setDiscountValue(e.target.value)}
                        className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#172033] mb-1">
                        Original Price (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={originalPrice}
                        onChange={(e) => setOriginalPrice(e.target.value)}
                        placeholder="Optional"
                        className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#172033] mb-1">
                        Offer Price (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={offerPrice}
                        onChange={(e) => setOfferPrice(e.target.value)}
                        placeholder="Optional"
                        className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#172033] mb-1">
                        Banner Image
                      </label>
                      <select
                        value={bannerUrl}
                        onChange={(e) => setBannerUrl(e.target.value)}
                        className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3 py-2.5 text-sm"
                      >
                        {BANNER_OPTIONS.map((b) => (
                          <option key={b.url} value={b.url}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#172033] mb-1">
                        Start Date
                      </label>
                      <input
                        type="date"
                        required
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#172033] mb-1">
                        End Date
                      </label>
                      <input
                        type="date"
                        required
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#172033] mb-1">
                        Terms &amp; Conditions
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={terms}
                        onChange={(e) => setTerms(e.target.value)}
                        className="w-full rounded-xl border border-[#E8EDF5] p-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#172033] mb-1">
                        Redemption Instructions
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={redemption}
                        onChange={(e) => setRedemption(e.target.value)}
                        className="w-full rounded-xl border border-[#E8EDF5] p-3 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-end gap-3 pt-2">
                    <button
                      type="button"
                      disabled={submittingOffer}
                      onClick={() => handleSubmitOffer(true)}
                      className="rounded-xl border border-[#E8EDF5] px-5 py-2.5 text-sm font-semibold text-[#14264B] hover:bg-[#F7F9FC]"
                    >
                      Save as Draft
                    </button>
                    <button
                      type="submit"
                      disabled={submittingOffer}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#2457D6] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#1D47B5] disabled:opacity-60"
                    >
                      {submittingOffer && (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      )}
                      Submit for Admin Approval
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {(activeTab === 'manage' ||
            activeTab === 'pending' ||
            activeTab === 'approved' ||
            activeTab === 'rejected' ||
            activeTab === 'expired') && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-[#14264B] capitalize">
                  {activeTab === 'manage' ? 'All Offers' : `${activeTab} Offers`}
                </h2>
                <div className="relative w-full sm:w-64">
                  <Search className="h-4 w-4 text-[#68748A] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter offers..."
                    className="w-full rounded-xl border border-[#E8EDF5] bg-white pl-9 pr-3 py-2 text-sm"
                  />
                </div>
              </div>

              {activeTab === 'manage' &&
                renderOffersTable(offers, 'No offers found.')}
              {activeTab === 'pending' &&
                renderOffersTable(pendingOffers, 'No pending offers in queue.')}
              {activeTab === 'approved' &&
                renderOffersTable(approvedOffers, 'No approved offers yet.')}
              {activeTab === 'rejected' &&
                renderOffersTable(
                  rejectedOffers,
                  'No rejected offers. Great job!'
                )}
              {activeTab === 'expired' &&
                renderOffersTable(expiredOffers, 'No expired offers.')}
            </div>
          )}

          {activeTab === 'analytics' && (
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-[#14264B]">
                Offer Performance Analytics
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-[#E8EDF5] bg-white p-5">
                  <p className="text-xs font-semibold text-[#68748A]">
                    Total Views
                  </p>
                  <p className="text-3xl font-extrabold text-[#14264B] mt-1">
                    {totalViews}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E8EDF5] bg-white p-5">
                  <p className="text-xs font-semibold text-[#68748A]">
                    Total Favourites
                  </p>
                  <p className="text-3xl font-extrabold text-[#2457D6] mt-1">
                    {totalSaves}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#E8EDF5] bg-white p-5">
                  <p className="text-xs font-semibold text-[#68748A]">
                    Save Rate
                  </p>
                  <p className="text-3xl font-extrabold text-[#15966B] mt-1">
                    {totalViews > 0
                      ? `${((totalSaves / totalViews) * 100).toFixed(1)}%`
                      : '0%'}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E8EDF5] bg-white p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#14264B]">
                  Top Offers by Views
                </h3>
                {[...offers]
                  .sort((a, b) => b.views_count - a.views_count)
                  .slice(0, 6)
                  .map((o) => {
                    const pct = Math.min(
                      100,
                      Math.round(
                        (o.views_count / Math.max(1, totalViews)) * 100 * 2.5
                      )
                    );
                    return (
                      <div key={o.id} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-[#172033] truncate pr-4">
                            {o.title}
                          </span>
                          <span className="text-[#2457D6] shrink-0">
                            {o.views_count} views • {o.favourites_count} saves
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#EEF4FF] overflow-hidden">
                          <div
                            className="h-full bg-[#2457D6] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#14264B]">
                Business Notifications
              </h2>
              {notifications.length === 0 ? (
                <div className="rounded-2xl border border-[#E8EDF5] bg-white p-10 text-center text-sm text-[#68748A]">
                  No notifications yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-2xl border border-[#E8EDF5] bg-white p-4"
                    >
                      <p className="text-sm font-bold text-[#14264B]">
                        {n.title}
                      </p>
                      <p className="text-xs text-[#68748A] mt-1">{n.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="rounded-3xl border border-[#E8EDF5] bg-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-[#14264B]">
                  Account &amp; Avatar Settings
                </h2>
                <p className="text-xs text-[#68748A] mt-1">
                  Update your profile photo, password, or contact preferences.
                </p>
              </div>
              <Link
                href="/profile"
                className="rounded-xl bg-[#2457D6] px-5 py-2.5 text-sm font-bold text-white"
              >
                Open My Profile
              </Link>
            </div>
          )}
        </>
      )}
    </DashboardShell>
  );
}

export default function BusinessDashboardPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading Business Dashboard...</div>}>
      <BusinessDashboardContent />
    </Suspense>
  );
}
