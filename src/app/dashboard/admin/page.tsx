'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  Flag,
  FolderTree,
  LayoutDashboard,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react';
import {
  DashboardShell,
  type DashboardNavItem,
} from '@/components/dashboard/DashboardShell';
import { UserAvatar } from '@/components/avatar/UserAvatar';
import { useLocalHub } from '@/components/providers/LocalHubProvider';
import type {
  ApprovalHistory,
  BusinessView,
  Category,
  OfferReport,
  OfferView,
  UserProfile,
} from '@/lib/types';

interface AdminReportRow extends OfferReport {
  offer_title: string;
  reporter_name: string;
}

function AdminDashboardContent() {
  const searchParams = useSearchParams();
  const { user, notify } = useLocalHub();
  const [activeTab, setActiveTab] = useState(
    searchParams.get('tab') || 'overview'
  );
  const [loading, setLoading] = useState(true);

  const [offers, setOffers] = useState<OfferView[]>([]);
  const [businesses, setBusinesses] = useState<BusinessView[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [reports, setReports] = useState<AdminReportRow[]>([]);
  const [history, setHistory] = useState<ApprovalHistory[]>([]);
  const [search, setSearch] = useState('');

  // Rejection modal state
  const [rejectTarget, setRejectTarget] = useState<{
    type: 'offer' | 'business';
    id: string;
    title: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // New Category form
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        setOffers(d.offers || []);
        setBusinesses(d.businesses || []);
        setUsers(d.users || []);
        setCategories(d.categories || []);
        setReports(d.reports || []);
        setHistory(d.approvalHistory || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user || (user.role !== 'admin' && user.role !== 'super_admin')) return;
    let active = true;
    fetch('/api/admin/overview', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!active) return;
        if (d) {
          setOffers(d.offers || []);
          setBusinesses(d.businesses || []);
          setUsers(d.users || []);
          setCategories(d.categories || []);
          setReports(d.reports || []);
          setHistory(d.approvalHistory || []);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleOfferAction = async (
    offerId: string,
    action: 'approve' | 'reject' | 'suspend' | 'feature' | 'unfeature',
    reason?: string
  ) => {
    const res = await fetch(`/api/admin/offers/${offerId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Action failed.', 'error');
      return;
    }
    notify(`Offer ${action} completed.`, 'success');
    await loadData();
  };

  const handleBusinessAction = async (
    bizId: string,
    status: 'approved' | 'rejected' | 'suspended',
    reason?: string
  ) => {
    const res = await fetch(`/api/admin/businesses/${bizId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Failed to update business.', 'error');
      return;
    }
    notify(`Business marked as ${status}.`, 'success');
    await loadData();
  };

  const handleToggleBusinessFeature = async (bizId: string) => {
    const res = await fetch(`/api/admin/businesses/${bizId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_feature' }),
    });
    if (res.ok) {
      notify('Business featured status updated.', 'success');
      await loadData();
    }
  };

  const handleToggleUserActive = async (userId: string) => {
    const res = await fetch('/api/super-admin/governance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_user_active', user_id: userId }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Unable to update user.', 'error');
      return;
    }
    notify('User account status updated.', 'success');
    await loadData();
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newCatName, description: newCatDesc }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Could not add category.', 'error');
      return;
    }
    setNewCatName('');
    setNewCatDesc('');
    notify('Category created!', 'success');
    await loadData();
  };

  const handleToggleCategory = async (cat: Category) => {
    const res = await fetch('/api/admin/categories', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: cat.id, is_active: !cat.is_active }),
    });
    if (res.ok) {
      notify('Category visibility updated.', 'success');
      await loadData();
    }
  };

  const handleResolveReport = async (
    reportId: string,
    status: 'resolved' | 'dismissed'
  ) => {
    const res = await fetch(`/api/admin/reports/${reportId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status,
        resolution_note:
          status === 'resolved'
            ? 'Verified and addressed by moderation team.'
            : 'Reviewed; offer terms match verified guidelines.',
      }),
    });
    if (res.ok) {
      notify(`Report marked ${status}.`, 'success');
      await loadData();
    }
  };

  const pendingOffers = offers.filter((o) => o.lifecycle_status === 'PENDING');
  const pendingBusinesses = businesses.filter(
    (b) => b.verification_status === 'pending'
  );
  const openReports = reports.filter((r) => r.status === 'open');
  const liveOffers = offers.filter((o) => o.lifecycle_status === 'ACTIVE');

  const navItems: DashboardNavItem[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: 'users',
      label: 'User Management',
      icon: <Users className="h-4 w-4" />,
      badge: users.length,
    },
    {
      id: 'businesses',
      label: 'Business Management',
      icon: <Building2 className="h-4 w-4" />,
    },
    {
      id: 'verification',
      label: 'Business Verification',
      icon: <ShieldCheck className="h-4 w-4" />,
      badge: pendingBusinesses.length,
    },
    {
      id: 'approvals',
      label: 'Offer Approval',
      icon: <CheckCircle2 className="h-4 w-4" />,
      badge: pendingOffers.length,
    },
    {
      id: 'categories',
      label: 'Category Management',
      icon: <FolderTree className="h-4 w-4" />,
    },
    {
      id: 'reports',
      label: 'Reports',
      icon: <Flag className="h-4 w-4" />,
      badge: openReports.length,
    },
    {
      id: 'featured',
      label: 'Featured Offers',
      icon: <Star className="h-4 w-4" />,
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  return (
    <DashboardShell
      title="Admin Moderation Console"
      roleLabel="Platform Admin"
      allowedRoles={['admin', 'super_admin']}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {loading ? (
        <div className="rounded-2xl border border-[#E8EDF5] bg-white p-10 text-center text-sm text-[#68748A]">
          Loading Admin Console...
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Pending Offers', value: pendingOffers.length },
                  {
                    label: 'Pending Businesses',
                    value: pendingBusinesses.length,
                  },
                  { label: 'Live Public Offers', value: liveOffers.length },
                  { label: 'Open Reports', value: openReports.length },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="rounded-2xl border border-[#E8EDF5] bg-white p-5"
                  >
                    <p className="text-xs font-semibold text-[#68748A]">
                      {k.label}
                    </p>
                    <p className="text-2xl font-extrabold text-[#14264B] mt-1">
                      {k.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-[#E8EDF5] bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#14264B]">
                      Offer Approval Queue
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('approvals')}
                      className="text-xs font-bold text-[#2457D6] hover:underline"
                    >
                      Review all
                    </button>
                  </div>
                  {pendingOffers.length === 0 ? (
                    <p className="text-xs text-[#68748A] py-4">
                      All offer submissions reviewed!
                    </p>
                  ) : (
                    pendingOffers.slice(0, 4).map((o) => (
                      <div
                        key={o.id}
                        className="rounded-xl border border-[#E8EDF5] p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#14264B] truncate">
                            {o.title}
                          </p>
                          <p className="text-xs text-[#68748A]">
                            {o.business.name} • {o.discount_label}
                          </p>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOfferAction(o.id, 'approve')}
                            className="rounded-lg bg-[#15966B] px-2.5 py-1.5 text-xs font-bold text-white"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTarget({
                                type: 'offer',
                                id: o.id,
                                title: o.title,
                              });
                              setRejectReason('');
                            }}
                            className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="rounded-2xl border border-[#E8EDF5] bg-white p-5 space-y-3">
                  <h3 className="text-base font-bold text-[#14264B]">
                    Recent Moderation History
                  </h3>
                  {history.slice(0, 5).map((h) => (
                    <div
                      key={h.id}
                      className="rounded-xl bg-[#F7F9FC] p-3 text-xs flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold uppercase text-[#2457D6]">
                          {h.entity_type} {h.action}
                        </span>
                        <span className="text-[#68748A] ml-2">
                          ({h.previous_status || 'NEW'} → {h.new_status})
                        </span>
                        {h.reason && (
                          <p className="text-[#68748A] mt-0.5">{h.reason}</p>
                        )}
                      </div>
                      <span className="text-[11px] text-[#68748A] shrink-0">
                        {h.actor_name || 'Moderator'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-[#14264B]">
                  User Management ({users.length})
                </h2>
                <div className="relative w-full sm:w-64">
                  <Search className="h-4 w-4 text-[#68748A] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name or email..."
                    className="w-full rounded-xl border border-[#E8EDF5] bg-white pl-9 pr-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="rounded-2xl border border-[#E8EDF5] bg-white overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F9FC] text-xs uppercase text-[#68748A] border-b border-[#E8EDF5]">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Avatar Type</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EDF5]">
                    {users
                      .filter(
                        (u) =>
                          !search.trim() ||
                          u.full_name
                            .toLowerCase()
                            .includes(search.toLowerCase()) ||
                          u.email.toLowerCase().includes(search.toLowerCase())
                      )
                      .map((u) => (
                        <tr key={u.id}>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <UserAvatar
                                src={u.avatar_url}
                                name={u.full_name}
                                preference={u.avatar_preference}
                                size="sm"
                              />
                              <div>
                                <p className="font-bold text-[#14264B]">
                                  {u.full_name}
                                </p>
                                <p className="text-xs text-[#68748A]">
                                  {u.email}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold uppercase text-[#2457D6]">
                            {u.role.replace('_', ' ')}
                          </td>
                          <td className="px-4 py-3 text-xs capitalize text-[#68748A]">
                            {u.avatar_type}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                u.is_active
                                  ? 'bg-[#15966B]/15 text-[#15966B]'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {u.is_active ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {u.id !== user?.id && (
                              <button
                                type="button"
                                onClick={() => handleToggleUserActive(u.id)}
                                className="rounded-lg border border-[#E8EDF5] px-3 py-1 text-xs font-semibold text-[#14264B] hover:bg-[#F7F9FC]"
                              >
                                {u.is_active ? 'Suspend' : 'Activate'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {(activeTab === 'businesses' || activeTab === 'verification') && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#14264B]">
                {activeTab === 'verification'
                  ? `Business Verification Queue (${pendingBusinesses.length})`
                  : `All Businesses (${businesses.length})`}
              </h2>
              <div className="rounded-2xl border border-[#E8EDF5] bg-white overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F9FC] text-xs uppercase text-[#68748A] border-b border-[#E8EDF5]">
                    <tr>
                      <th className="px-4 py-3">Business</th>
                      <th className="px-4 py-3">Location</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Featured</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EDF5]">
                    {(activeTab === 'verification'
                      ? pendingBusinesses
                      : businesses
                    ).map((b) => (
                      <tr key={b.id}>
                        <td className="px-4 py-3">
                          <p className="font-bold text-[#14264B]">{b.name}</p>
                          <p className="text-xs text-[#68748A]">
                            {b.category?.name}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#68748A]">
                          {b.locality?.name || b.city.name}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              b.verification_status === 'approved'
                                ? 'bg-[#15966B]/15 text-[#15966B]'
                                : b.verification_status === 'pending'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {b.verification_status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => handleToggleBusinessFeature(b.id)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                              b.is_featured
                                ? 'bg-[#EEF4FF] text-[#2457D6]'
                                : 'bg-[#F7F9FC] text-[#68748A]'
                            }`}
                          >
                            {b.is_featured ? 'Featured' : 'Standard'}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          {b.verification_status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleBusinessAction(b.id, 'approved')
                              }
                              className="rounded-lg bg-[#15966B] px-3 py-1 text-xs font-bold text-white"
                            >
                              Approve
                            </button>
                          )}
                          {b.verification_status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget({
                                  type: 'business',
                                  id: b.id,
                                  title: b.name,
                                });
                                setRejectReason('');
                              }}
                              className="rounded-lg bg-red-50 px-3 py-1 text-xs font-bold text-red-700"
                            >
                              Reject
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'approvals' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#14264B]">
                Offer Approval Workflow ({pendingOffers.length} Pending)
              </h2>
              <div className="rounded-2xl border border-[#E8EDF5] bg-white overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F9FC] text-xs uppercase text-[#68748A] border-b border-[#E8EDF5]">
                    <tr>
                      <th className="px-4 py-3">Offer Title</th>
                      <th className="px-4 py-3">Business</th>
                      <th className="px-4 py-3">Discount</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Dates</th>
                      <th className="px-4 py-3 text-right">Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EDF5]">
                    {offers.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3 font-semibold text-[#14264B] max-w-xs">
                          <div className="truncate">{o.title}</div>
                          {o.rejection_reason && (
                            <p className="text-[11px] font-normal text-red-600 mt-0.5">
                              {o.rejection_reason}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#68748A]">
                          {o.business.name}
                        </td>
                        <td className="px-4 py-3 text-xs font-bold text-[#2457D6]">
                          {o.discount_label}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              o.lifecycle_status === 'PENDING'
                                ? 'bg-amber-100 text-amber-800'
                                : o.lifecycle_status === 'ACTIVE'
                                ? 'bg-[#15966B]/15 text-[#15966B]'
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
                        <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                          {o.workflow_status !== 'APPROVED' && (
                            <button
                              type="button"
                              onClick={() => handleOfferAction(o.id, 'approve')}
                              className="rounded-lg bg-[#15966B] px-3 py-1 text-xs font-bold text-white"
                            >
                              Approve
                            </button>
                          )}
                          {o.workflow_status !== 'REJECTED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget({
                                  type: 'offer',
                                  id: o.id,
                                  title: o.title,
                                });
                                setRejectReason('');
                              }}
                              className="rounded-lg bg-red-50 px-3 py-1 text-xs font-bold text-red-700"
                            >
                              Reject
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'categories' && (
            <div className="space-y-6">
              <h2 className="text-xl font-bold text-[#14264B]">
                Category Management
              </h2>
              <form
                onSubmit={handleCreateCategory}
                className="rounded-2xl border border-[#E8EDF5] bg-white p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
              >
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Category Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="e.g., Travel & Stays"
                    className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    placeholder="Short category summary"
                    className="w-full rounded-xl border border-[#E8EDF5] px-3.5 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#2457D6] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1D47B5]"
                >
                  Add Category
                </button>
              </form>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="rounded-2xl border border-[#E8EDF5] bg-white p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <h3 className="text-sm font-bold text-[#14264B]">
                        {cat.name}
                      </h3>
                      <p className="text-xs text-[#68748A] mt-1">
                        {cat.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleCategory(cat)}
                      className={`rounded-lg py-1.5 text-xs font-bold ${
                        cat.is_active
                          ? 'bg-[#15966B]/10 text-[#15966B]'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {cat.is_active ? 'Active' : 'Hidden'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#14264B]">
                Customer Offer Reports ({reports.length})
              </h2>
              <div className="rounded-2xl border border-[#E8EDF5] bg-white overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F9FC] text-xs uppercase text-[#68748A] border-b border-[#E8EDF5]">
                    <tr>
                      <th className="px-4 py-3">Offer</th>
                      <th className="px-4 py-3">Reporter</th>
                      <th className="px-4 py-3">Reason</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EDF5]">
                    {reports.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 font-semibold text-[#14264B]">
                          {r.offer_title}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#68748A]">
                          {r.reporter_name}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#172033]">
                          <div>{r.reason}</div>
                          {r.details && (
                            <p className="text-[11px] text-[#68748A]">
                              {r.details}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#2457D6]">
                            {r.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2">
                          {r.status === 'open' && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleResolveReport(r.id, 'resolved')
                                }
                                className="rounded-lg bg-[#15966B] px-3 py-1 text-xs font-bold text-white"
                              >
                                Resolve
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleResolveReport(r.id, 'dismissed')
                                }
                                className="rounded-lg border border-[#E8EDF5] px-3 py-1 text-xs font-semibold text-[#68748A]"
                              >
                                Dismiss
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'featured' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#14264B]">
                Featured Offers Management
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {liveOffers.map((o) => (
                  <div
                    key={o.id}
                    className="rounded-2xl border border-[#E8EDF5] bg-white p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#14264B] truncate">
                        {o.title}
                      </p>
                      <p className="text-xs text-[#68748A]">
                        {o.business.name} • {o.discount_label}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleOfferAction(
                          o.id,
                          o.is_featured ? 'unfeature' : 'feature'
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold shrink-0 ${
                        o.is_featured
                          ? 'bg-[#2457D6] text-white'
                          : 'border border-[#E8EDF5] text-[#172033]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {o.is_featured ? 'Featured' : 'Set Featured'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'analytics' && (
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-[#14264B]">
                Platform Moderation Analytics
              </h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Offers', value: offers.length },
                  { label: 'Active Live', value: liveOffers.length },
                  {
                    label: 'Expired',
                    value: offers.filter(
                      (o) => o.lifecycle_status === 'EXPIRED'
                    ).length,
                  },
                  {
                    label: 'Verified Businesses',
                    value: businesses.filter(
                      (b) => b.verification_status === 'approved'
                    ).length,
                  },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="rounded-2xl border border-[#E8EDF5] bg-white p-5"
                  >
                    <p className="text-xs font-semibold text-[#68748A]">
                      {s.label}
                    </p>
                    <p className="text-2xl font-extrabold text-[#14264B] mt-1">
                      {s.value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="rounded-3xl border border-[#E8EDF5] bg-white p-6 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#14264B]">
                  Admin Profile &amp; Preferences
                </h2>
                <p className="text-xs text-[#68748A]">
                  Manage your moderator avatar, photo, and credentials.
                </p>
              </div>
              <Link
                href="/profile"
                className="rounded-xl bg-[#2457D6] px-5 py-2.5 text-sm font-bold text-white"
              >
                My Profile
              </Link>
            </div>
          )}
        </>
      )}

      {/* Mandatory Rejection Reason Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14264B]/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#E8EDF5] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8EDF5]">
              <h3 className="text-base font-bold text-[#14264B]">
                Reject {rejectTarget.type === 'offer' ? 'Offer' : 'Business'}
              </h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1 text-[#68748A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (rejectTarget.type === 'offer') {
                  await handleOfferAction(
                    rejectTarget.id,
                    'reject',
                    rejectReason
                  );
                } else {
                  await handleBusinessAction(
                    rejectTarget.id,
                    'rejected',
                    rejectReason
                  );
                }
                setRejectTarget(null);
              }}
              className="p-5 space-y-4"
            >
              <p className="text-xs text-[#68748A]">
                Provide a clear rejection reason for{' '}
                <strong className="text-[#172033]">{rejectTarget.title}</strong>:
              </p>
              <textarea
                rows={3}
                required
                minLength={5}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Explain why this listing cannot be approved..."
                className="w-full rounded-xl border border-[#E8EDF5] p-3 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="rounded-xl border border-[#E8EDF5] px-4 py-2 text-sm font-semibold text-[#68748A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading Admin Console...</div>}>
      <AdminDashboardContent />
    </Suspense>
  );
}
