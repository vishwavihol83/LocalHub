'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Camera,
  LogOut,
  Menu,
  ShieldAlert,
  User as UserIcon,
  X,
} from 'lucide-react';
import { LocalHubLogo } from '@/components/brand/LocalHubLogo';
import { UserAvatar } from '@/components/avatar/UserAvatar';
import { AvatarPickerModal } from '@/components/avatar/AvatarPickerModal';
import { useLocalHub } from '@/components/providers/LocalHubProvider';
import type { UserRole } from '@/lib/types';

export interface DashboardNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number | string;
}

interface DashboardShellProps {
  title: string;
  roleLabel: string;
  allowedRoles: UserRole[];
  navItems: DashboardNavItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  children: React.ReactNode;
}

export function DashboardShell({
  title,
  roleLabel,
  allowedRoles,
  navItems,
  activeTab,
  onTabChange,
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const { user, authLoading, logout, openAuthModal, setUserDirect, notify } =
    useLocalHub();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F9FC] p-6">
        <div className="rounded-2xl border border-[#E8EDF5] bg-white px-8 py-6 text-sm font-semibold text-[#68748A] shadow-xs">
          Loading {title}...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7F9FC] p-4">
        <div className="w-full max-w-md rounded-3xl border border-[#E8EDF5] bg-white p-8 text-center shadow-sm space-y-4">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-[#EEF4FF] text-[#2457D6] flex items-center justify-center">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-[#14264B]">
            Sign in required for {title}
          </h1>
          <p className="text-sm text-[#68748A]">
            Please sign in with an authorized account to access this dashboard.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="rounded-xl bg-[#2457D6] px-5 py-2.5 text-sm font-bold text-white"
            >
              Login
            </button>
            <Link
              href="/"
              className="rounded-xl border border-[#E8EDF5] px-5 py-2.5 text-sm font-semibold text-[#172033]"
            >
              Explore Marketplace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!allowedRoles.includes(user.role)) {
    const ownDashboard =
      user.role === 'super_admin'
        ? '/dashboard/super-admin'
        : user.role === 'admin'
        ? '/dashboard/admin'
        : user.role === 'business_owner'
        ? '/dashboard/business'
        : '/dashboard/customer';

    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F7F9FC] p-4">
        <div className="w-full max-w-md rounded-3xl border border-[#E8EDF5] bg-white p-8 text-center shadow-sm space-y-4">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-[#14264B]">
            Access Restricted
          </h1>
          <p className="text-sm text-[#68748A]">
            Your current role (<strong>{user.role.replace('_', ' ')}</strong>)
            does not have permission to open {title}.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href={ownDashboard}
              className="rounded-xl bg-[#2457D6] px-5 py-2.5 text-sm font-bold text-white"
            >
              Go to My Dashboard
            </Link>
            <Link
              href="/"
              className="rounded-xl border border-[#E8EDF5] px-5 py-2.5 text-sm font-semibold text-[#172033]"
            >
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const SidebarContent = (
    <div className="flex h-full flex-col">
      <div className="px-5 py-5 border-b border-[#E8EDF5]">
        <LocalHubLogo size="sm" />
        <span className="mt-2 inline-block rounded-full bg-[#EEF4FF] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2457D6]">
          {roleLabel}
        </span>
      </div>

      {/* User Avatar + Name Block */}
      <div className="px-4 py-4 border-b border-[#E8EDF5]">
        <div className="flex items-center gap-3 rounded-2xl bg-[#F7F9FC] p-3 border border-[#E8EDF5]">
          <button
            type="button"
            onClick={() => setAvatarModalOpen(true)}
            className="relative group shrink-0"
            title="Change profile photo or avatar"
          >
            <UserAvatar
              src={user.avatar_url}
              name={user.full_name}
              preference={user.avatar_preference}
              size="md"
            />
            <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-[#2457D6] text-white flex items-center justify-center shadow-xs">
              <Camera className="h-2.5 w-2.5" />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#14264B] truncate">
              {user.full_name}
            </p>
            <p className="text-[11px] text-[#68748A] truncate">{user.email}</p>
          </div>
        </div>
      </div>

      {/* Nav Items */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onTabChange(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                active
                  ? 'bg-[#2457D6] text-white shadow-xs'
                  : 'text-[#68748A] hover:bg-[#F7F9FC] hover:text-[#172033]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && Number(item.badge) > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-[#EEF4FF] text-[#2457D6]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Actions */}
      <div className="p-3 border-t border-[#E8EDF5] space-y-1">
        <Link
          href="/profile"
          className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#172033] hover:bg-[#F7F9FC]"
        >
          <UserIcon className="h-4 w-4 text-[#2457D6]" />
          My Profile &amp; Avatar
        </Link>
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#172033] hover:bg-[#F7F9FC]"
        >
          <ArrowLeft className="h-4 w-4 text-[#2457D6]" />
          Public Marketplace
        </Link>
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.push('/');
          }}
          className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F7F9FC]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-68 shrink-0 border-r border-[#E8EDF5] bg-white sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-[#14264B]/60 backdrop-blur-sm">
          <div className="w-72 max-w-[85vw] bg-white h-full shadow-2xl relative">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute top-4 right-4 rounded-lg p-1.5 text-[#68748A] hover:bg-[#F7F9FC]"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-[#E8EDF5] bg-white/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden rounded-xl border border-[#E8EDF5] p-2 text-[#172033]"
              aria-label="Open dashboard menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-[#14264B] truncate">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/explore"
              className="hidden sm:inline-flex items-center rounded-xl border border-[#E8EDF5] bg-[#F7F9FC] px-3 py-1.5 text-xs font-semibold text-[#172033] hover:bg-[#EEF4FF]"
            >
              Explore Live Offers
            </Link>
            <button
              type="button"
              onClick={() => setAvatarModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-[#E8EDF5] bg-white pl-1 pr-3 py-1 hover:border-[#2457D6]/40"
              title="Customize Profile Photo"
            >
              <UserAvatar
                src={user.avatar_url}
                name={user.full_name}
                preference={user.avatar_preference}
                size="sm"
              />
              <span className="hidden sm:inline text-xs font-semibold text-[#172033]">
                {user.full_name}
              </span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      <AvatarPickerModal
        isOpen={avatarModalOpen}
        user={user}
        onClose={() => setAvatarModalOpen(false)}
        onUpdated={(updated) => {
          setUserDirect(updated);
          notify('Profile avatar updated!', 'success');
        }}
      />
    </div>
  );
}
