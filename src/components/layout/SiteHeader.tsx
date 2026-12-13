'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Navigation,
  Search,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { LocalHubLogo } from '@/components/brand/LocalHubLogo';
import { UserAvatar } from '@/components/avatar/UserAvatar';
import { useLocalHub } from '@/components/providers/LocalHubProvider';
import { ALLOWED_RADII, type AllowedRadius } from '@/lib/geo';

interface SuggestionItem {
  type: 'offer' | 'business' | 'category';
  id: string;
  slug: string;
  label: string;
  sublabel: string;
}

function getDashboardRoute(role?: string) {
  if (role === 'super_admin') return '/dashboard/super-admin';
  if (role === 'admin') return '/dashboard/admin';
  if (role === 'business_owner') return '/dashboard/business';
  return '/dashboard/customer';
}

export function SiteHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    user,
    unreadNotifications,
    cities,
    localities,
    location,
    setLocationState,
    requestBrowserGps,
    gpsStatus,
    logout,
    openAuthModal,
  } = useLocalHub();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [locationMenuOpen, setLocationMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [localitySearch, setLocalitySearch] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);

  const locRef = useRef<HTMLDivElement | null>(null);
  const userRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (locRef.current && !locRef.current.contains(e.target as Node)) {
        setLocationMenuOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSuggestOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      return;
    }
    const timer = setTimeout(() => {
      fetch(
        `/api/offers?suggest=1&q=${encodeURIComponent(trimmed)}&city=${encodeURIComponent(
          location.citySlug
        )}`
      )
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data.suggestions)) {
            setSuggestions(data.suggestions);
          }
        })
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, location.citySlug]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSuggestOpen(false);
    setMobileMenuOpen(false);
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (location.citySlug) params.set('city', location.citySlug);
    if (location.localitySlug) params.set('locality', location.localitySlug);
    params.set('radius', String(location.radiusKm));
    router.push(`/explore?${params.toString()}`);
  };

  const activeCity =
    cities.find((c) => c.slug === location.citySlug) || cities[0];
  const cityLocalities = localities.filter(
    (l) =>
      (!activeCity || l.city_id === activeCity.id) &&
      (!localitySearch.trim() ||
        l.name.toLowerCase().includes(localitySearch.trim().toLowerCase()))
  );

  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/explore', label: 'Explore Offers' },
    { href: '/categories', label: 'Categories' },
    { href: '/businesses', label: 'Businesses' },
    { href: '/categories/events-experiences', label: 'Events' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8EDF5] bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-3">
          {/* Left: Logo + Nav */}
          <div className="flex items-center gap-6">
            <LocalHubLogo size="sm" />
            <nav className="hidden xl:flex items-center gap-1" aria-label="Main">
              {navLinks.map((item) => {
                const active =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-[#EEF4FF] text-[#2457D6]'
                        : 'text-[#68748A] hover:bg-[#F7F9FC] hover:text-[#172033]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Center: Location Picker + Search (Desktop) */}
          <div className="hidden lg:flex flex-1 max-w-xl items-center gap-2">
            {/* Location Selector */}
            <div className="relative" ref={locRef}>
              <button
                type="button"
                onClick={() => setLocationMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8EDF5] bg-[#F7F9FC] px-3 py-2 text-xs font-semibold text-[#172033] hover:border-[#2457D6]/40 transition-colors whitespace-nowrap"
              >
                <MapPin className="h-3.5 w-3.5 text-[#2457D6]" />
                <span>
                  {location.localityName
                    ? `${location.localityName}, ${location.cityName}`
                    : location.cityName}
                </span>
                <span className="rounded bg-[#EEF4FF] px-1.5 py-0.5 text-[10px] text-[#2457D6]">
                  {location.radiusKm} km
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#68748A]" />
              </button>

              {locationMenuOpen && (
                <div className="absolute left-0 mt-2 w-80 rounded-2xl border border-[#E8EDF5] bg-white p-4 shadow-xl z-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#68748A]">
                      Select City &amp; Area
                    </span>
                    <button
                      type="button"
                      onClick={() => requestBrowserGps()}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2457D6] hover:underline"
                    >
                      <Navigation className="h-3 w-3" />
                      {gpsStatus === 'requesting' ? 'Locating...' : 'Use GPS'}
                    </button>
                  </div>

                  {/* City buttons */}
                  <div className="grid grid-cols-2 gap-2">
                    {cities.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setLocationState({
                            citySlug: c.slug,
                            cityName: c.name,
                            localitySlug: null,
                            localityName: null,
                            lat: c.latitude,
                            lng: c.longitude,
                            source: 'manual',
                          });
                        }}
                        className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all ${
                          location.citySlug === c.slug
                            ? 'border-[#2457D6] bg-[#EEF4FF] text-[#2457D6]'
                            : 'border-[#E8EDF5] text-[#172033] hover:bg-[#F7F9FC]'
                        }`}
                      >
                        {c.name}
                        <span className="block text-[10px] font-normal text-[#68748A]">
                          {c.state}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Locality search */}
                  <div>
                    <input
                      type="text"
                      value={localitySearch}
                      onChange={(e) => setLocalitySearch(e.target.value)}
                      placeholder={`Search areas in ${location.cityName}...`}
                      className="w-full rounded-xl border border-[#E8EDF5] px-3 py-1.5 text-xs focus:border-[#2457D6] focus:outline-none"
                    />
                    <div className="mt-2 max-h-36 overflow-y-auto flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setLocationState({
                            localitySlug: null,
                            localityName: null,
                            lat: activeCity?.latitude ?? null,
                            lng: activeCity?.longitude ?? null,
                            source: 'manual',
                          });
                          setLocationMenuOpen(false);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                          !location.localitySlug
                            ? 'bg-[#2457D6] text-white'
                            : 'bg-[#F7F9FC] text-[#68748A] hover:text-[#172033]'
                        }`}
                      >
                        All {location.cityName}
                      </button>
                      {cityLocalities.map((loc) => (
                        <button
                          key={loc.id}
                          type="button"
                          onClick={() => {
                            setLocationState({
                              localitySlug: loc.slug,
                              localityName: loc.name,
                              lat: loc.latitude,
                              lng: loc.longitude,
                              source: 'manual',
                            });
                            setLocationMenuOpen(false);
                          }}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                            location.localitySlug === loc.slug
                              ? 'bg-[#2457D6] text-white'
                              : 'bg-[#F7F9FC] text-[#68748A] hover:text-[#172033]'
                          }`}
                        >
                          {loc.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Radius */}
                  <div>
                    <span className="block text-[11px] font-semibold text-[#68748A] mb-1.5">
                      Discovery Radius
                    </span>
                    <div className="flex items-center gap-1.5">
                      {ALLOWED_RADII.map((r: AllowedRadius) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setLocationState({ radiusKm: r })}
                          className={`flex-1 rounded-lg py-1 text-[11px] font-semibold border ${
                            location.radiusKm === r
                              ? 'border-[#2457D6] bg-[#EEF4FF] text-[#2457D6]'
                              : 'border-[#E8EDF5] text-[#68748A]'
                          }`}
                        >
                          {r}km
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Search bar with suggestions */}
            <div className="relative flex-1" ref={searchRef}>
              <form onSubmit={handleSearchSubmit}>
                <Search className="h-4 w-4 text-[#68748A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSuggestOpen(true)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchQuery(val);
                    if (val.trim().length < 2) setSuggestions([]);
                    setSuggestOpen(true);
                  }}
                  placeholder="Search offers, cafes, salons, areas..."
                  className="w-full rounded-xl border border-[#E8EDF5] bg-[#F7F9FC] pl-9 pr-3 py-2 text-xs text-[#172033] focus:bg-white focus:border-[#2457D6] focus:outline-none"
                />
              </form>

              {suggestOpen && suggestions.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 rounded-2xl border border-[#E8EDF5] bg-white p-2 shadow-xl z-50">
                  {suggestions.map((s) => (
                    <button
                      key={`${s.type}-${s.id}`}
                      type="button"
                      onClick={() => {
                        setSuggestOpen(false);
                        if (s.type === 'offer') router.push(`/offers/${s.slug}`);
                        else if (s.type === 'business')
                          router.push(`/businesses/${s.slug}`);
                        else router.push(`/categories/${s.slug}`);
                      }}
                      className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-[#F7F9FC]"
                    >
                      <div>
                        <div className="text-xs font-semibold text-[#172033]">
                          {s.label}
                        </div>
                        <div className="text-[11px] text-[#68748A]">
                          {s.sublabel}
                        </div>
                      </div>
                      <span className="rounded-md bg-[#EEF4FF] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#2457D6]">
                        {s.type}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Auth / Profile + Mobile Toggle */}
          <div className="flex items-center gap-2.5">
            {user ? (
              <div className="flex items-center gap-2" ref={userRef}>
                <Link
                  href={`${getDashboardRoute(user.role)}?tab=notifications`}
                  className="relative rounded-xl border border-[#E8EDF5] p-2 text-[#68748A] hover:bg-[#F7F9FC] hover:text-[#172033]"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadNotifications > 0 && (
                    <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#2457D6] text-[10px] font-bold text-white flex items-center justify-center">
                      {unreadNotifications}
                    </span>
                  )}
                </Link>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((v) => !v)}
                    className="inline-flex items-center gap-2 rounded-full border border-[#E8EDF5] bg-white pl-1 pr-2.5 py-1 hover:border-[#2457D6]/40 transition-colors"
                    aria-label="Account menu"
                  >
                    <UserAvatar
                      src={user.avatar_url}
                      name={user.full_name}
                      preference={user.avatar_preference}
                      size="sm"
                    />
                    <span className="hidden sm:inline text-xs font-semibold text-[#172033] max-w-[120px] truncate">
                      {user.full_name}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-[#68748A]" />
                  </button>

                  {userMenuOpen && (
                    <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#E8EDF5] bg-white p-2 shadow-xl z-50">
                      <div className="flex items-center gap-3 px-3 py-2.5 border-b border-[#E8EDF5] mb-1">
                        <UserAvatar
                          src={user.avatar_url}
                          name={user.full_name}
                          preference={user.avatar_preference}
                          size="md"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#172033] truncate">
                            {user.full_name}
                          </p>
                          <p className="text-[11px] text-[#68748A] truncate">
                            {user.email}
                          </p>
                          <span className="inline-block mt-0.5 rounded-full bg-[#EEF4FF] px-2 py-0.5 text-[10px] font-bold uppercase text-[#2457D6]">
                            {user.role.replace('_', ' ')}
                          </span>
                        </div>
                      </div>

                      <Link
                        href={getDashboardRoute(user.role)}
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#172033] hover:bg-[#F7F9FC]"
                      >
                        <LayoutDashboard className="h-4 w-4 text-[#2457D6]" />
                        Dashboard
                      </Link>
                      <Link
                        href="/profile"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[#172033] hover:bg-[#F7F9FC]"
                      >
                        <UserIcon className="h-4 w-4 text-[#2457D6]" />
                        My Profile &amp; Avatar
                      </Link>
                      <button
                        type="button"
                        onClick={async () => {
                          setUserMenuOpen(false);
                          await logout();
                          router.refresh();
                        }}
                        className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="rounded-xl px-3.5 py-2 text-sm font-semibold text-[#14264B] hover:bg-[#F7F9FC]"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2457D6] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D47B5] transition-colors shadow-sm"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Sign Up
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="xl:hidden rounded-xl border border-[#E8EDF5] p-2 text-[#172033] hover:bg-[#F7F9FC]"
              aria-label="Toggle mobile menu"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-[#E8EDF5] bg-white px-4 py-4 space-y-4">
          {user && (
            <div className="flex items-center justify-between rounded-xl bg-[#F7F9FC] p-3 border border-[#E8EDF5]">
              <div className="flex items-center gap-2.5 min-w-0">
                <UserAvatar
                  src={user.avatar_url}
                  name={user.full_name}
                  preference={user.avatar_preference}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#172033] truncate">
                    {user.full_name}
                  </p>
                  <p className="text-xs text-[#68748A] truncate">
                    {user.role.replace('_', ' ')}
                  </p>
                </div>
              </div>
              <Link
                href="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg bg-white border border-[#E8EDF5] px-3 py-1.5 text-xs font-semibold text-[#2457D6]"
              >
                Edit Profile
              </Link>
            </div>
          )}

          {/* Mobile Search & City */}
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search offers, businesses, areas..."
              className="flex-1 rounded-xl border border-[#E8EDF5] bg-[#F7F9FC] px-3.5 py-2 text-sm focus:border-[#2457D6] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#2457D6] px-4 py-2 text-sm font-semibold text-white"
            >
              Search
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            {cities.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  setLocationState({
                    citySlug: c.slug,
                    cityName: c.name,
                    localitySlug: null,
                    localityName: null,
                    lat: c.latitude,
                    lng: c.longitude,
                    source: 'manual',
                  })
                }
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold border ${
                  location.citySlug === c.slug
                    ? 'border-[#2457D6] bg-[#EEF4FF] text-[#2457D6]'
                    : 'border-[#E8EDF5] text-[#68748A]'
                }`}
              >
                {c.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => requestBrowserGps()}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E8EDF5] px-3 py-1.5 text-xs font-semibold text-[#2457D6]"
            >
              <Navigation className="h-3 w-3" />
              Use GPS
            </button>
          </div>

          <nav className="grid grid-cols-2 gap-2">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl border border-[#E8EDF5] px-3 py-2.5 text-sm font-semibold text-[#172033] hover:bg-[#F7F9FC]"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {!user && (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E8EDF5]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuthModal('login');
                }}
                className="rounded-xl border border-[#E8EDF5] py-2.5 text-sm font-semibold text-[#14264B]"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openAuthModal('signup');
                }}
                className="rounded-xl bg-[#2457D6] py-2.5 text-sm font-semibold text-white"
              >
                Sign Up
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
