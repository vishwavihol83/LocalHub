'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Activity,
  FileText,
  Globe2,
  KeyRound,
  LayoutDashboard,
  Lock,
  Settings,
  Shield,
  UserCog,
} from 'lucide-react';
import {
  DashboardShell,
  type DashboardNavItem,
} from '@/components/dashboard/DashboardShell';
import { UserAvatar } from '@/components/avatar/UserAvatar';
import { useLocalHub } from '@/components/providers/LocalHubProvider';
import type {
  AdminRoleRecord,
  ApprovalHistory,
  AuditLog,
  City,
  Locality,
  PlatformSetting,
  UserProfile,
  UserRole,
} from '@/lib/types';

function SuperAdminDashboardContent() {
  const searchParams = useSearchParams();
  const { user, systemMode, notify } = useLocalHub();
  const [activeTab, setActiveTab] = useState(
    searchParams.get('tab') || 'overview'
  );
  const [loading, setLoading] = useState(true);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [localities, setLocalities] = useState<Locality[]>([]);
  const [roles, setRoles] = useState<AdminRoleRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [approvalHistory, setApprovalHistory] = useState<ApprovalHistory[]>([]);
  const [settings, setSettings] = useState<PlatformSetting[]>([]);

  // Add city form
  const [cityName, setCityName] = useState('');
  const [cityState, setCityState] = useState('Gujarat');
  const [cityLat, setCityLat] = useState('');
  const [cityLng, setCityLng] = useState('');

  // Add locality form
  const [locCityId, setLocCityId] = useState('');
  const [locName, setLocName] = useState('');
  const [locLat, setLocLat] = useState('');
  const [locLng, setLocLng] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        setUsers(d.users || []);
        setCities(d.cities || []);
        setLocalities(d.localities || []);
        setRoles(d.adminRoles || []);
        setAuditLogs(d.auditLogs || []);
        setApprovalHistory(d.approvalHistory || []);
        setSettings(d.platformSettings || []);
        if (d.cities?.length > 0 && !locCityId) {
          setLocCityId(d.cities[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [locCityId]);

  useEffect(() => {
    if (!user || user.role !== 'super_admin') return;
    let active = true;
    fetch('/api/admin/overview', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!active) return;
        if (d) {
          setUsers(d.users || []);
          setCities(d.cities || []);
          setLocalities(d.localities || []);
          setRoles(d.adminRoles || []);
          setAuditLogs(d.auditLogs || []);
          setApprovalHistory(d.approvalHistory || []);
          setSettings(d.platformSettings || []);
          if (d.cities?.length > 0) {
            setLocCityId((prev) => prev || d.cities[0].id);
          }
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

  const postGov = async (payload: Record<string, unknown>, successMsg: string) => {
    const res = await fetch('/api/super-admin/governance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Governance action failed.', 'error');
      return;
    }
    notify(successMsg, 'success');
    await loadData();
  };

  const navItems: DashboardNavItem[] = [
    {
      id: 'overview',
      label: 'Platform Overview',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: 'admins',
      label: 'Admin Management',
      icon: <UserCog className="h-4 w-4" />,
    },
    {
      id: 'permissions',
      label: 'Role Permissions',
      icon: <KeyRound className="h-4 w-4" />,
    },
    {
      id: 'cities',
      label: 'City Management',
      icon: <Globe2 className="h-4 w-4" />,
      badge: cities.filter((c) => c.is_active).length,
    },
    {
      id: 'settings',
      label: 'Platform Settings',
      icon: <Settings className="h-4 w-4" />,
    },
    {
      id: 'audit',
      label: 'Audit Logs',
      icon: <FileText className="h-4 w-4" />,
      badge: auditLogs.length,
    },
    {
      id: 'activity',
      label: 'System Activity',
      icon: <Activity className="h-4 w-4" />,
    },
    {
      id: 'security',
      label: 'Security Management',
      icon: <Shield className="h-4 w-4" />,
    },
  ];

  return (
    <DashboardShell
      title="Super Admin Governance"
      roleLabel="Super Admin"
      allowedRoles={['super_admin']}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {loading ? (
        <div className="rounded-2xl border border-[#E8EDF5] bg-white p-10 text-center text-sm text-[#68748A]">
          Loading Super Admin Console...
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Platform Users', value: users.length },
                  {
                    label: 'Active Launch Cities',
                    value: cities.filter((c) => c.is_active).length,
                  },
                  { label: 'Total Localities', value: localities.length },
                  { label: 'Audit Events Logged', value: auditLogs.length },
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

              <div className="rounded-2xl border border-[#E8EDF5] bg-white p-6 space-y-3">
                <h2 className="text-base font-bold text-[#14264B]">
                  Recent Audit Events
                </h2>
                {auditLogs.slice(0, 6).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl bg-[#F7F9FC] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#2457D6]">
                        {log.action}
                      </span>
                      <span className="text-[#68748A] ml-2">
                        by {log.actor_email || 'System'} ({log.actor_role})
                      </span>
                    </div>
                    <span className="text-[#68748A]">
                      {new Date(log.created_at).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'admins' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#14264B]">
                Admin &amp; Role Assignment
              </h2>
              <div className="rounded-2xl border border-[#E8EDF5] bg-white overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F9FC] text-xs uppercase text-[#68748A] border-b border-[#E8EDF5]">
                    <tr>
                      <th className="px-4 py-3">User</th>
                      <th className="px-4 py-3">Current Role</th>
                      <th className="px-4 py-3">Assign Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EDF5]">
                    {users.map((u) => (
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
                        <td className="px-4 py-3 text-xs font-bold uppercase text-[#2457D6]">
                          {u.role.replace('_', ' ')}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={u.role}
                            disabled={u.id === user?.id}
                            onChange={(e) =>
                              postGov(
                                {
                                  action: 'update_user_role',
                                  user_id: u.id,
                                  role: e.target.value as UserRole,
                                },
                                `Updated ${u.full_name}'s role.`
                              )
                            }
                            className="rounded-xl border border-[#E8EDF5] bg-white px-3 py-1.5 text-xs font-semibold"
                          >
                            <option value="customer">Customer</option>
                            <option value="business_owner">
                              Business Owner
                            </option>
                            <option value="admin">Platform Admin</option>
                            <option value="super_admin">Super Admin</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'permissions' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#14264B]">
                Role Permissions Matrix
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {roles.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-[#E8EDF5] bg-white p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold text-[#14264B]">
                        {r.name}
                      </h3>
                      <span className="rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#2457D6]">
                        {r.slug}
                      </span>
                    </div>
                    <p className="text-xs text-[#68748A]">{r.description}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {r.permissions.map((perm) => (
                        <span
                          key={perm}
                          className="rounded-lg bg-[#F7F9FC] border border-[#E8EDF5] px-2.5 py-1 text-[11px] font-medium text-[#172033]"
                        >
                          {perm}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'cities' && (
            <div className="space-y-6">
              <h2 className="text-xl font-bold text-[#14264B]">
                City &amp; All-India Expansion Management
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {cities.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-[#E8EDF5] bg-white p-5 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <h3 className="text-base font-bold text-[#14264B]">
                        {c.name}
                      </h3>
                      <p className="text-xs text-[#68748A]">
                        {c.state}, {c.country}
                      </p>
                      <p className="text-[11px] text-[#68748A] mt-1">
                        {
                          localities.filter((l) => l.city_id === c.id).length
                        }{' '}
                        localities
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        postGov(
                          { action: 'toggle_city', city_id: c.id },
                          `${c.name} status updated.`
                        )
                      }
                      className={`rounded-xl py-2 text-xs font-bold ${
                        c.is_active
                          ? 'bg-[#15966B] text-white'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {c.is_active ? 'Active City' : 'Activate City'}
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    postGov(
                      {
                        action: 'add_city',
                        name: cityName,
                        state: cityState,
                        latitude: Number(cityLat),
                        longitude: Number(cityLng),
                      },
                      `${cityName} added to LocalHub!`
                    );
                    setCityName('');
                  }}
                  className="rounded-2xl border border-[#E8EDF5] bg-white p-5 space-y-3"
                >
                  <h3 className="text-sm font-bold text-[#14264B]">
                    Add New Indian City
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={cityName}
                      onChange={(e) => setCityName(e.target.value)}
                      placeholder="City Name (e.g., Rajkot)"
                      className="rounded-xl border border-[#E8EDF5] px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={cityState}
                      onChange={(e) => setCityState(e.target.value)}
                      placeholder="State"
                      className="rounded-xl border border-[#E8EDF5] px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      step="any"
                      required
                      value={cityLat}
                      onChange={(e) => setCityLat(e.target.value)}
                      placeholder="Latitude (e.g., 22.3039)"
                      className="rounded-xl border border-[#E8EDF5] px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      step="any"
                      required
                      value={cityLng}
                      onChange={(e) => setCityLng(e.target.value)}
                      placeholder="Longitude (e.g., 70.8022)"
                      className="rounded-xl border border-[#E8EDF5] px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#2457D6] px-5 py-2 text-xs font-bold text-white"
                  >
                    Launch City
                  </button>
                </form>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    postGov(
                      {
                        action: 'add_locality',
                        city_id: locCityId,
                        name: locName,
                        latitude: Number(locLat),
                        longitude: Number(locLng),
                        is_popular: true,
                      },
                      `${locName} locality added!`
                    );
                    setLocName('');
                  }}
                  className="rounded-2xl border border-[#E8EDF5] bg-white p-5 space-y-3"
                >
                  <h3 className="text-sm font-bold text-[#14264B]">
                    Add Area / Locality
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={locCityId}
                      onChange={(e) => setLocCityId(e.target.value)}
                      className="rounded-xl border border-[#E8EDF5] bg-white px-3 py-2 text-sm"
                    >
                      {cities.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={locName}
                      onChange={(e) => setLocName(e.target.value)}
                      placeholder="Area Name"
                      className="rounded-xl border border-[#E8EDF5] px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      step="any"
                      required
                      value={locLat}
                      onChange={(e) => setLocLat(e.target.value)}
                      placeholder="Latitude"
                      className="rounded-xl border border-[#E8EDF5] px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      step="any"
                      required
                      value={locLng}
                      onChange={(e) => setLocLng(e.target.value)}
                      placeholder="Longitude"
                      className="rounded-xl border border-[#E8EDF5] px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#2457D6] px-5 py-2 text-xs font-bold text-white"
                  >
                    Add Locality
                  </button>
                </form>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#14264B]">
                Platform Configuration Settings
              </h2>
              <div className="rounded-2xl border border-[#E8EDF5] bg-white divide-y divide-[#E8EDF5]">
                {settings.map((s) => (
                  <div
                    key={s.key}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#14264B]">
                        {s.key}
                      </p>
                      <p className="text-xs text-[#68748A]">{s.description}</p>
                    </div>
                    {typeof s.value === 'boolean' ? (
                      <button
                        type="button"
                        onClick={() =>
                          postGov(
                            {
                              action: 'update_setting',
                              key: s.key,
                              value: !s.value,
                            },
                            `Updated ${s.key}`
                          )
                        }
                        className={`rounded-xl px-4 py-2 text-xs font-bold ${
                          s.value
                            ? 'bg-[#15966B] text-white'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {s.value ? 'Enabled' : 'Disabled'}
                      </button>
                    ) : (
                      <span className="rounded-xl bg-[#EEF4FF] px-3 py-1.5 text-xs font-mono font-bold text-[#2457D6]">
                        {JSON.stringify(s.value)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'audit' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#14264B]">
                Audit Logs ({auditLogs.length})
              </h2>
              <div className="rounded-2xl border border-[#E8EDF5] bg-white overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7F9FC] uppercase text-[#68748A] border-b border-[#E8EDF5]">
                    <tr>
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Actor</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Resource</th>
                      <th className="px-4 py-3">Metadata</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EDF5]">
                    {auditLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-3 text-[#68748A] whitespace-nowrap">
                          {new Date(l.created_at).toLocaleString('en-IN')}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#14264B]">
                          {l.actor_email || 'System'}
                        </td>
                        <td className="px-4 py-3 font-bold text-[#2457D6]">
                          {l.action}
                        </td>
                        <td className="px-4 py-3 text-[#172033]">
                          {l.resource_type}
                        </td>
                        <td className="px-4 py-3 font-mono text-[#68748A]">
                          {JSON.stringify(l.metadata)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'activity' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#14264B]">
                System Moderation &amp; Approval Activity
              </h2>
              <div className="space-y-3">
                {approvalHistory.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-2xl border border-[#E8EDF5] bg-white p-4 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#14264B]">
                        {h.entity_type.toUpperCase()} • {h.action.toUpperCase()}
                      </p>
                      <p className="text-[#68748A] mt-0.5">
                        {h.previous_status || 'NEW'} → {h.new_status}{' '}
                        {h.reason ? `• ${h.reason}` : ''}
                      </p>
                    </div>
                    <span className="text-[#68748A]">
                      {new Date(h.created_at).toLocaleDateString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-[#14264B]">
                Security &amp; Access Governance
              </h2>
              <div className="rounded-2xl border border-[#E8EDF5] bg-white p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <Lock className="h-5 w-5 text-[#2457D6] mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-[#14264B]">
                      Active Runtime Backend Mode
                    </h3>
                    <p className="text-xs text-[#68748A] mt-1">
                      Current Mode:{' '}
                      <strong className="text-[#14264B]">
                        {systemMode === 'supabase'
                          ? 'Supabase Live Production Mode'
                          : 'Local Demo Sandbox Mode (DEMO Data)'}
                      </strong>
                    </p>
                  </div>
                </div>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#172033]">
                  {[
                    'Server-side RBAC enforcement on every API route',
                    'Business owners blocked from approving their own offers',
                    'Avatar uploads restricted to owner user ID + 2MB JPG/PNG/WEBP',
                    'Supabase Row Level Security & Storage policies ready in supabase/migrations/',
                  ].map((item) => (
                    <li
                      key={item}
                      className="rounded-xl bg-[#F7F9FC] border border-[#E8EDF5] p-3 font-medium"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </>
      )}
    </DashboardShell>
  );
}

export default function SuperAdminDashboardPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading Super Admin Console...</div>}>
      <SuperAdminDashboardContent />
    </Suspense>
  );
}
