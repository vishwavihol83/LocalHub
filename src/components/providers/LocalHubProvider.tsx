'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type {
  Category,
  City,
  Locality,
  LocationContextState,
  UserProfile,
} from '@/lib/types';
import type { AllowedRadius } from '@/lib/geo';
import { AuthModal } from '@/components/auth/AuthModal';

interface ToastMessage {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'error';
}

interface LocalHubContextValue {
  user: UserProfile | null;
  authLoading: boolean;
  unreadNotifications: number;
  systemMode: 'supabase' | 'local_demo_sandbox';
  cities: City[];
  localities: Locality[];
  categories: Category[];
  location: LocationContextState;
  setLocationState: (next: Partial<LocationContextState>) => void;
  requestBrowserGps: () => Promise<boolean>;
  gpsStatus: 'idle' | 'requesting' | 'granted' | 'denied';
  refreshAuth: () => Promise<void>;
  setUserDirect: (user: UserProfile | null) => void;
  logout: () => Promise<void>;
  openAuthModal: (mode?: 'login' | 'signup' | 'forgot', promptText?: string) => void;
  closeAuthModal: () => void;
  notify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

const DEFAULT_LOCATION: LocationContextState = {
  citySlug: 'ahmedabad',
  cityName: 'Ahmedabad',
  localitySlug: null,
  localityName: null,
  radiusKm: 15,
  lat: null,
  lng: null,
  source: 'manual',
};

const LocalHubContext = createContext<LocalHubContextValue | null>(null);

export function LocalHubProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [systemMode, setSystemMode] = useState<'supabase' | 'local_demo_sandbox'>(
    'local_demo_sandbox'
  );
  const [cities, setCities] = useState<City[]>([]);
  const [localities, setLocalities] = useState<Locality[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [location, setLocation] = useState<LocationContextState>(DEFAULT_LOCATION);
  const [gpsStatus, setGpsStatus] = useState<
    'idle' | 'requesting' | 'granted' | 'denied'
  >('idle');

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup' | 'forgot'>(
    'login'
  );
  const [authModalPrompt, setAuthModalPrompt] = useState<string | undefined>(
    undefined
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (message: string, tone: 'success' | 'info' | 'error' = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
        setUnreadNotifications(Number(data.unreadNotifications || 0));
      }
    } catch {
      // ignore
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        if (data) {
          setUser(data.user || null);
          setUnreadNotifications(Number(data.unreadNotifications || 0));
        }
        setAuthLoading(false);
      })
      .catch(() => {
        if (active) setAuthLoading(false);
      });

    fetch('/api/locations')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.cities)) setCities(data.cities);
        if (Array.isArray(data.localities)) setLocalities(data.localities);
        if (Array.isArray(data.categories)) setCategories(data.categories);
      })
      .catch(() => {});

    fetch('/api/health')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data.mode === 'supabase' || data.mode === 'local_demo_sandbox') {
          setSystemMode(data.mode);
        }
      })
      .catch(() => {});

    // Hydrate saved manual location preference asynchronously
    queueMicrotask(() => {
      if (!active) return;
      try {
        const saved = localStorage.getItem('localhub_location_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          setLocation((prev) => ({ ...prev, ...parsed }));
        }
      } catch {
        // ignore
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const setLocationState = useCallback(
    (next: Partial<LocationContextState>) => {
      setLocation((prev) => {
        const merged = { ...prev, ...next };
        try {
          localStorage.setItem('localhub_location_v1', JSON.stringify(merged));
          document.cookie = `localhub_location=${encodeURIComponent(
            JSON.stringify({
              citySlug: merged.citySlug,
              localitySlug: merged.localitySlug,
              radiusKm: merged.radiusKm,
              lat: merged.lat,
              lng: merged.lng,
            })
          )}; path=/; max-age=2592000; SameSite=Lax`;
        } catch {
          // ignore
        }
        return merged;
      });
    },
    []
  );

  const requestBrowserGps = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGpsStatus('denied');
      notify('Browser geolocation is unavailable. Manual city selection remains active.', 'info');
      return false;
    }

    setGpsStatus('requesting');
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const userLat = pos.coords.latitude;
          const userLng = pos.coords.longitude;

          // Determine nearest active city from coordinates without fabricating distances
          let nearestCity = cities[0];
          let minDist = Infinity;
          for (const c of cities) {
            const d = Math.hypot(c.latitude - userLat, c.longitude - userLng);
            if (d < minDist) {
              minDist = d;
              nearestCity = c;
            }
          }

          setLocationState({
            citySlug: nearestCity?.slug || location.citySlug,
            cityName: nearestCity?.name || location.cityName,
            localitySlug: null,
            localityName: 'Current GPS Location',
            lat: userLat,
            lng: userLng,
            source: 'gps',
          });
          setGpsStatus('granted');
          notify('Using your live GPS coordinates for accurate distances.', 'success');
          resolve(true);
        },
        () => {
          setGpsStatus('denied');
          notify(
            'Location permission declined. Continuing with manual city discovery.',
            'info'
          );
          resolve(false);
        },
        { enableHighAccuracy: false, timeout: 8000 }
      );
    });
  }, [cities, location.cityName, location.citySlug, notify, setLocationState]);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setUnreadNotifications(0);
    notify('Signed out of LocalHub.', 'info');
  }, [notify]);

  const openAuthModal = useCallback(
    (mode: 'login' | 'signup' | 'forgot' = 'login', promptText?: string) => {
      setAuthModalMode(mode);
      setAuthModalPrompt(promptText);
      setAuthModalOpen(true);
    },
    []
  );

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthModalPrompt(undefined);
  }, []);

  return (
    <LocalHubContext.Provider
      value={{
        user,
        authLoading,
        unreadNotifications,
        systemMode,
        cities,
        localities,
        categories,
        location,
        setLocationState,
        requestBrowserGps,
        gpsStatus,
        refreshAuth,
        setUserDirect: setUser,
        logout,
        openAuthModal,
        closeAuthModal,
        notify,
      }}
    >
      {children}

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        promptMessage={authModalPrompt}
        onClose={closeAuthModal}
        onSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          refreshAuth();
          closeAuthModal();
          notify(`Welcome back, ${loggedInUser.full_name}!`, 'success');
        }}
      />

      {/* Toast stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-xl border px-4 py-3 text-sm font-medium shadow-lg backdrop-blur-sm transition-all ${
                t.tone === 'success'
                  ? 'bg-[#15966B] text-white border-[#15966B]'
                  : t.tone === 'error'
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-[#14264B] text-white border-[#14264B]'
              }`}
            >
              {t.message}
            </div>
          ))}
        </div>
      )}
    </LocalHubContext.Provider>
  );
}

export function useLocalHub() {
  const ctx = useContext(LocalHubContext);
  if (!ctx) {
    throw new Error('useLocalHub must be used within LocalHubProvider');
  }
  return ctx;
}

export type { AllowedRadius };
