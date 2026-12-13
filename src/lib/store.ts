import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { isServerlessReadOnlyEnv } from './env';
import { createInitialSeedDatabase, type LocalHubDatabase } from './seed-demo';
import { calculateDistanceKm } from './geo';
import {
  computeOfferLifecycleStatus,
  formatDiscountLabel,
  isOfferPubliclyLive,
  isOfferPubliclyViewableOnDetail,
  slugify,
} from './lifecycle';
import { getDefaultAvatarUrl } from './avatars';
import { hashPassword, verifyPassword } from './session';
import type {
  AvatarPreference,
  AvatarType,
  Business,
  BusinessVerificationStatus,
  BusinessView,
  DiscountType,
  Offer,
  OfferReport,
  OfferView,
  OfferWorkflowStatus,
  UserProfile,
  UserRole,
} from './types';

const DATA_DIR = path.join(process.cwd(), '.localhub-data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

declare global {
  var __localhubDbCache: LocalHubDatabase | undefined;
}

export function canUseLocalDiskStorage(): boolean {
  if (isServerlessReadOnlyEnv()) return false;
  try {
    fs.accessSync(process.cwd(), fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function ensureDirs(): boolean {
  if (!canUseLocalDiskStorage()) return false;
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    return true;
  } catch {
    return false;
  }
}

export function getDb(): LocalHubDatabase {
  if (globalThis.__localhubDbCache) {
    return globalThis.__localhubDbCache;
  }

  if (canUseLocalDiskStorage()) {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw) as LocalHubDatabase;
        if (parsed && Array.isArray(parsed.offers) && Array.isArray(parsed.users)) {
          globalThis.__localhubDbCache = parsed;
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed if file is unreadable or corrupted
    }
  }

  const seeded = createInitialSeedDatabase();
  saveDb(seeded);
  return seeded;
}

export function saveDb(db: LocalHubDatabase): void {
  globalThis.__localhubDbCache = db;
  if (!ensureDirs()) return;
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
  } catch {
    // Graceful fallback if filesystem is read-only
  }
}

export function stripPassword(
  user: UserProfile & { password_hash?: string }
): UserProfile {
  const { password_hash: _ignored, ...profile } = user;
  void _ignored;
  return profile;
}

export function enrichOffer(
  offer: Offer,
  db: LocalHubDatabase,
  opts?: {
    fromLat?: number | null;
    fromLng?: number | null;
    userId?: string | null;
  }
): OfferView | null {
  const business = db.businesses.find((b) => b.id === offer.business_id);
  const category = db.categories.find((c) => c.id === offer.category_id);
  const city = db.cities.find((c) => c.id === offer.city_id);
  if (!business || !category || !city) return null;

  const locality = offer.locality_id
    ? db.localities.find((l) => l.id === offer.locality_id) ?? null
    : null;
  const images = db.offer_images
    .filter((img) => img.offer_id === offer.id)
    .sort((a, b) => a.display_order - b.display_order);

  const targetLat = business.latitude ?? locality?.latitude ?? null;
  const targetLng = business.longitude ?? locality?.longitude ?? null;
  const distance_km = calculateDistanceKm(
    opts?.fromLat,
    opts?.fromLng,
    targetLat,
    targetLng
  );

  const is_favourited = opts?.userId
    ? db.favourites.some(
        (f) => f.user_id === opts.userId && f.offer_id === offer.id
      )
    : false;

  return {
    ...offer,
    lifecycle_status: computeOfferLifecycleStatus(
      offer.workflow_status,
      offer.start_date,
      offer.end_date,
      business.verification_status
    ),
    business,
    category,
    city,
    locality,
    images,
    distance_km,
    is_favourited,
  };
}

export function enrichBusiness(
  business: Business,
  db: LocalHubDatabase,
  opts?: { fromLat?: number | null; fromLng?: number | null }
): BusinessView | null {
  const city = db.cities.find((c) => c.id === business.city_id);
  if (!city) return null;
  const category = business.category_id
    ? db.categories.find((c) => c.id === business.category_id) ?? null
    : null;
  const locality = business.locality_id
    ? db.localities.find((l) => l.id === business.locality_id) ?? null
    : null;

  const businessOffers = db.offers.filter((o) => o.business_id === business.id);
  const live_offers_count = businessOffers.filter((o) =>
    isOfferPubliclyLive(o, business.verification_status)
  ).length;

  const distance_km = calculateDistanceKm(
    opts?.fromLat,
    opts?.fromLng,
    business.latitude ?? locality?.latitude ?? null,
    business.longitude ?? locality?.longitude ?? null
  );

  return {
    ...business,
    category,
    city,
    locality,
    live_offers_count,
    total_offers_count: businessOffers.length,
    distance_km,
  };
}

export interface OfferQueryParams {
  citySlug?: string;
  localitySlug?: string;
  categorySlug?: string;
  search?: string;
  minDiscount?: number;
  maxPrice?: number;
  radiusKm?: number;
  fromLat?: number | null;
  fromLng?: number | null;
  sort?: 'trending' | 'newest' | 'nearest' | 'highest_discount' | 'ending_soon';
  userId?: string | null;
}

export function queryPublicLiveOffers(params: OfferQueryParams = {}): OfferView[] {
  const db = getDb();
  const now = new Date();
  const q = params.search?.trim().toLowerCase() || '';

  const results: OfferView[] = [];

  for (const offer of db.offers) {
    const business = db.businesses.find((b) => b.id === offer.business_id);
    if (!business) continue;
    if (!isOfferPubliclyLive(offer, business.verification_status, now)) continue;

    const enriched = enrichOffer(offer, db, {
      fromLat: params.fromLat,
      fromLng: params.fromLng,
      userId: params.userId,
    });
    if (!enriched) continue;

    if (params.citySlug && params.citySlug !== 'all') {
      if (enriched.city.slug !== params.citySlug) continue;
    }

    if (params.localitySlug && params.localitySlug !== 'all') {
      if (enriched.locality?.slug !== params.localitySlug) continue;
    }

    if (params.categorySlug && params.categorySlug !== 'all') {
      if (enriched.category.slug !== params.categorySlug) continue;
    }

    if (typeof params.minDiscount === 'number' && params.minDiscount > 0) {
      if (enriched.discount_type === 'percentage') {
        if (enriched.discount_value < params.minDiscount) continue;
      } else if (enriched.original_price && enriched.offer_price !== null) {
        const effectivePct =
          ((enriched.original_price - enriched.offer_price) /
            enriched.original_price) *
          100;
        if (effectivePct < params.minDiscount) continue;
      } else {
        continue;
      }
    }

    if (typeof params.maxPrice === 'number' && params.maxPrice > 0) {
      if (enriched.offer_price !== null && enriched.offer_price > params.maxPrice) {
        continue;
      }
    }

    if (
      typeof params.radiusKm === 'number' &&
      params.radiusKm > 0 &&
      enriched.distance_km !== null
    ) {
      if (enriched.distance_km > params.radiusKm) continue;
    }

    if (q) {
      const haystack = [
        enriched.title,
        enriched.description,
        enriched.business.name,
        enriched.category.name,
        enriched.locality?.name || '',
        enriched.city.name,
        enriched.discount_label,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) continue;
    }

    results.push(enriched);
  }

  switch (params.sort) {
    case 'nearest':
      results.sort((a, b) => {
        if (a.distance_km === null && b.distance_km === null) return 0;
        if (a.distance_km === null) return 1;
        if (b.distance_km === null) return -1;
        return a.distance_km - b.distance_km;
      });
      break;
    case 'highest_discount':
      results.sort((a, b) => {
        const pctA =
          a.discount_type === 'percentage'
            ? a.discount_value
            : a.original_price && a.offer_price !== null
            ? ((a.original_price - a.offer_price) / a.original_price) * 100
            : 0;
        const pctB =
          b.discount_type === 'percentage'
            ? b.discount_value
            : b.original_price && b.offer_price !== null
            ? ((b.original_price - b.offer_price) / b.original_price) * 100
            : 0;
        return pctB - pctA;
      });
      break;
    case 'ending_soon':
      results.sort(
        (a, b) =>
          new Date(a.end_date).getTime() - new Date(b.end_date).getTime()
      );
      break;
    case 'newest':
      results.sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      break;
    case 'trending':
    default:
      results.sort((a, b) => {
        const scoreA =
          (a.is_featured ? 1000 : 0) +
          (a.is_trending ? 400 : 0) +
          a.views_count +
          a.favourites_count * 4;
        const scoreB =
          (b.is_featured ? 1000 : 0) +
          (b.is_trending ? 400 : 0) +
          b.views_count +
          b.favourites_count * 4;
        return scoreB - scoreA;
      });
      break;
  }

  return results;
}

export function getPublicOfferDetail(
  slugOrId: string,
  opts?: { fromLat?: number | null; fromLng?: number | null; userId?: string | null; includeInternal?: boolean }
): OfferView | null {
  const db = getDb();
  const offer = db.offers.find(
    (o) => o.slug === slugOrId || o.id === slugOrId
  );
  if (!offer) return null;

  const business = db.businesses.find((b) => b.id === offer.business_id);
  if (!business) return null;

  if (!opts?.includeInternal) {
    if (!isOfferPubliclyViewableOnDetail(offer, business.verification_status)) {
      return null;
    }
  }

  return enrichOffer(offer, db, opts);
}

export function incrementOfferView(offerId: string, userId?: string | null): void {
  const db = getDb();
  const offer = db.offers.find((o) => o.id === offerId);
  if (!offer) return;
  offer.views_count += 1;

  if (userId) {
    const existingIdx = db.recently_viewed.findIndex(
      (r) => r.user_id === userId && r.offer_id === offerId
    );
    const now = new Date().toISOString();
    if (existingIdx >= 0) {
      db.recently_viewed[existingIdx].viewed_at = now;
    } else {
      db.recently_viewed.unshift({
        id: crypto.randomUUID(),
        user_id: userId,
        offer_id: offerId,
        viewed_at: now,
      });
    }
  }
  saveDb(db);
}

export function listPublicBusinesses(opts?: {
  citySlug?: string;
  categorySlug?: string;
  search?: string;
  fromLat?: number | null;
  fromLng?: number | null;
}): BusinessView[] {
  const db = getDb();
  const q = opts?.search?.trim().toLowerCase() || '';
  const results: BusinessView[] = [];

  for (const b of db.businesses) {
    if (b.verification_status !== 'approved') continue;
    const enriched = enrichBusiness(b, db, opts);
    if (!enriched) continue;
    if (opts?.citySlug && opts.citySlug !== 'all' && enriched.city.slug !== opts.citySlug) {
      continue;
    }
    if (
      opts?.categorySlug &&
      opts.categorySlug !== 'all' &&
      enriched.category?.slug !== opts.categorySlug
    ) {
      continue;
    }
    if (q) {
      const hay = `${enriched.name} ${enriched.description} ${enriched.address_line} ${enriched.locality?.name || ''}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    results.push(enriched);
  }

  return results.sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
}

export function getPublicBusinessDetail(
  slugOrId: string,
  opts?: { fromLat?: number | null; fromLng?: number | null; userId?: string | null }
): { business: BusinessView; offers: OfferView[] } | null {
  const db = getDb();
  const b = db.businesses.find((item) => item.slug === slugOrId || item.id === slugOrId);
  if (!b || b.verification_status !== 'approved') return null;

  const business = enrichBusiness(b, db, opts);
  if (!business) return null;

  const offers = db.offers
    .filter(
      (o) =>
        o.business_id === b.id &&
        isOfferPubliclyViewableOnDetail(o, b.verification_status)
    )
    .map((o) => enrichOffer(o, db, opts))
    .filter((x): x is OfferView => Boolean(x));

  return { business, offers };
}

export function authenticateLocalUser(
  email: string,
  password: string
): UserProfile | null {
  const db = getDb();
  const normalized = email.trim().toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === normalized);
  if (!user || !user.is_active) return null;
  if (!verifyPassword(password, user.password_hash)) return null;
  return stripPassword(user);
}

export function registerLocalUser(input: {
  full_name: string;
  email: string;
  password: string;
  phone?: string;
  city_id?: string;
  role?: 'customer' | 'business_owner';
  avatar_preference?: AvatarPreference;
  business_name?: string;
  business_address?: string;
  business_category_id?: string;
  business_locality_id?: string;
}): { user?: UserProfile; error?: string } {
  const db = getDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    return { error: 'Please enter a valid email address.' };
  }
  if (!input.full_name || input.full_name.trim().length < 2) {
    return { error: 'Full name must be at least 2 characters.' };
  }
  if (!input.password || input.password.length < 6) {
    return { error: 'Password must be at least 6 characters.' };
  }
  if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return { error: 'An account with this email already exists.' };
  }

  const pref: AvatarPreference =
    input.avatar_preference === 'female' ||
    input.avatar_preference === 'male' ||
    input.avatar_preference === 'neutral'
      ? input.avatar_preference
      : 'neutral';

  const safeRole: UserRole =
    input.role === 'business_owner' ? 'business_owner' : 'customer';

  const defaultCity =
    db.cities.find((c) => c.id === input.city_id) ||
    db.cities.find((c) => c.is_active) ||
    db.cities[0];

  const now = new Date().toISOString();
  const userId = crypto.randomUUID();
  const newUser: UserProfile & { password_hash: string } = {
    id: userId,
    full_name: input.full_name.trim(),
    email: normalizedEmail,
    phone: input.phone?.trim() || null,
    city_id: defaultCity?.id || null,
    preferred_locality_id: null,
    preferred_location: defaultCity ? `${defaultCity.name}, ${defaultCity.state}` : null,
    role: safeRole,
    avatar_url: getDefaultAvatarUrl(pref),
    avatar_type: pref,
    avatar_preference: pref,
    is_active: true,
    created_at: now,
    updated_at: now,
    password_hash: hashPassword(input.password),
  };

  db.users.push(newUser);

  if (safeRole === 'business_owner' && input.business_name?.trim()) {
    const bizId = crypto.randomUUID();
    const baseSlug = slugify(input.business_name);
    const slug = `${baseSlug}-${bizId.slice(0, 6)}`;
    const biz: Business = {
      id: bizId,
      owner_id: userId,
      name: input.business_name.trim(),
      slug,
      description: `${input.business_name.trim()} — Registered local partner on LocalHub.`,
      category_id: input.business_category_id || db.categories[0]?.id || null,
      city_id: defaultCity.id,
      locality_id: input.business_locality_id || null,
      address_line: input.business_address?.trim() || `${defaultCity.name}, Gujarat`,
      latitude: defaultCity.latitude,
      longitude: defaultCity.longitude,
      phone: input.phone?.trim() || null,
      email: normalizedEmail,
      website: null,
      logo_url: '/banners/dining.svg',
      cover_url: '/banners/dining.svg',
      verification_status: 'pending',
      rejection_reason: null,
      is_featured: false,
      is_demo: false,
      created_at: now,
      updated_at: now,
    };
    db.businesses.push(biz);
    db.business_members.push({
      id: crypto.randomUUID(),
      business_id: bizId,
      user_id: userId,
      member_role: 'owner',
      created_at: now,
    });
  }

  db.notifications.unshift({
    id: crypto.randomUUID(),
    user_id: userId,
    title: 'Welcome to LocalHub!',
    message:
      safeRole === 'business_owner'
        ? 'Your business account is ready. Complete your business profile and submit your first offer for verification.'
        : 'Explore verified local offers in Ahmedabad & Gandhinagar and save your favourites.',
    type: 'success',
    link: safeRole === 'business_owner' ? '/dashboard/business' : '/explore',
    is_read: false,
    created_at: now,
  });

  saveDb(db);
  return { user: stripPassword(newUser) };
}

export function getLocalUserById(userId: string): UserProfile | null {
  const db = getDb();
  const user = db.users.find((u) => u.id === userId);
  return user ? stripPassword(user) : null;
}

export function updateLocalUserProfile(
  userId: string,
  updates: {
    full_name?: string;
    phone?: string | null;
    city_id?: string | null;
    preferred_locality_id?: string | null;
    preferred_location?: string | null;
  }
): { user?: UserProfile; error?: string } {
  const db = getDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return { error: 'User profile not found.' };

  if (updates.full_name !== undefined) {
    if (updates.full_name.trim().length < 2) {
      return { error: 'Full name must be at least 2 characters.' };
    }
    user.full_name = updates.full_name.trim();
  }
  if (updates.phone !== undefined) {
    user.phone = updates.phone ? updates.phone.trim() : null;
  }
  if (updates.city_id !== undefined) {
    user.city_id = updates.city_id || null;
  }
  if (updates.preferred_locality_id !== undefined) {
    user.preferred_locality_id = updates.preferred_locality_id || null;
  }
  if (updates.preferred_location !== undefined) {
    user.preferred_location = updates.preferred_location
      ? updates.preferred_location.trim()
      : null;
  }
  user.updated_at = new Date().toISOString();

  saveDb(db);
  return { user: stripPassword(user) };
}

export function updateLocalUserAvatar(
  userId: string,
  payload: {
    avatar_type: AvatarType;
    avatar_preference?: AvatarPreference;
    avatar_url: string;
  }
): { user?: UserProfile; error?: string } {
  const db = getDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return { error: 'User not found.' };

  if (payload.avatar_preference) {
    user.avatar_preference = payload.avatar_preference;
  }
  user.avatar_type = payload.avatar_type;
  user.avatar_url = payload.avatar_url;
  user.updated_at = new Date().toISOString();

  saveDb(db);
  return { user: stripPassword(user) };
}

export function changeLocalUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): { ok: boolean; error?: string } {
  const db = getDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return { ok: false, error: 'User not found.' };
  if (!verifyPassword(currentPassword, user.password_hash)) {
    return { ok: false, error: 'Current password is incorrect.' };
  }
  if (!newPassword || newPassword.length < 6) {
    return { ok: false, error: 'New password must be at least 6 characters.' };
  }
  user.password_hash = hashPassword(newPassword);
  user.updated_at = new Date().toISOString();
  saveDb(db);
  return { ok: true };
}

export function toggleUserFavourite(
  userId: string,
  offerId: string
): { favourited: boolean; count: number } {
  const db = getDb();
  const offer = db.offers.find((o) => o.id === offerId);
  if (!offer) return { favourited: false, count: 0 };

  const idx = db.favourites.findIndex(
    (f) => f.user_id === userId && f.offer_id === offerId
  );
  let favourited = false;
  if (idx >= 0) {
    db.favourites.splice(idx, 1);
    offer.favourites_count = Math.max(0, offer.favourites_count - 1);
    favourited = false;
  } else {
    db.favourites.unshift({
      id: crypto.randomUUID(),
      user_id: userId,
      offer_id: offerId,
      created_at: new Date().toISOString(),
    });
    offer.favourites_count += 1;
    favourited = true;
  }
  saveDb(db);
  return { favourited, count: offer.favourites_count };
}

export function listUserFavourites(userId: string): OfferView[] {
  const db = getDb();
  const favIds = db.favourites
    .filter((f) => f.user_id === userId)
    .map((f) => f.offer_id);
  return favIds
    .map((id) => db.offers.find((o) => o.id === id))
    .filter((o): o is Offer => Boolean(o))
    .map((o) => enrichOffer(o, db, { userId }))
    .filter((x): x is OfferView => Boolean(x));
}

export function listUserRecentlyViewed(userId: string): OfferView[] {
  const db = getDb();
  const rows = db.recently_viewed
    .filter((r) => r.user_id === userId)
    .sort((a, b) => new Date(b.viewed_at).getTime() - new Date(a.viewed_at).getTime());

  return rows
    .map((r) => db.offers.find((o) => o.id === r.offer_id))
    .filter((o): o is Offer => Boolean(o))
    .map((o) => enrichOffer(o, db, { userId }))
    .filter((x): x is OfferView => Boolean(x));
}

export function submitOfferReport(input: {
  offer_id: string;
  reporter_id: string;
  reason: string;
  details?: string;
}): OfferReport {
  const db = getDb();
  const now = new Date().toISOString();
  const report: OfferReport = {
    id: crypto.randomUUID(),
    offer_id: input.offer_id,
    reporter_id: input.reporter_id,
    reason: input.reason.trim(),
    details: input.details?.trim() || null,
    status: 'open',
    resolution_note: null,
    resolved_by: null,
    created_at: now,
    updated_at: now,
  };
  db.reports.unshift(report);
  saveDb(db);
  return report;
}

export function appendAuditLog(
  db: LocalHubDatabase,
  actor: UserProfile | null,
  action: string,
  resource_type: string,
  resource_id: string | null,
  metadata: Record<string, unknown> = {}
) {
  db.audit_logs.unshift({
    id: crypto.randomUUID(),
    actor_id: actor?.id || null,
    actor_email: actor?.email || null,
    actor_role: actor?.role || null,
    action,
    resource_type,
    resource_id,
    metadata,
    ip_address: '127.0.0.1',
    created_at: new Date().toISOString(),
  });
}

export function createBusinessOffer(
  actor: UserProfile,
  input: {
    business_id: string;
    title: string;
    description: string;
    category_id: string;
    discount_type: DiscountType;
    discount_value: number;
    original_price?: number | null;
    offer_price?: number | null;
    banner_url?: string | null;
    start_date: string;
    end_date: string;
    terms: string;
    redemption_instructions: string;
    save_as_draft?: boolean;
  }
): { offer?: Offer; error?: string } {
  const db = getDb();
  const business = db.businesses.find((b) => b.id === input.business_id);
  if (!business) return { error: 'Business not found.' };

  if (
    business.owner_id !== actor.id &&
    actor.role !== 'admin' &&
    actor.role !== 'super_admin'
  ) {
    return { error: 'You do not have permission to submit offers for this business.' };
  }

  // Enforce: Business owners CANNOT approve their own offers or publish directly
  const status: OfferWorkflowStatus = input.save_as_draft ? 'DRAFT' : 'PENDING';
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const cat = db.categories.find((c) => c.id === input.category_id);

  const defaultBannerMap: Record<string, string> = {
    'restaurants-cafes': '/banners/dining.svg',
    'shopping-fashion': '/banners/fashion.svg',
    'beauty-wellness': '/banners/beauty.svg',
    'fitness-lifestyle': '/banners/fitness.svg',
    electronics: '/banners/electronics.svg',
    education: '/banners/education.svg',
    'events-experiences': '/banners/events.svg',
    'home-services': '/banners/home.svg',
  };

  const bannerUrl =
    input.banner_url?.trim() ||
    (cat ? defaultBannerMap[cat.slug] : undefined) ||
    '/banners/dining.svg';

  const offer: Offer = {
    id,
    business_id: business.id,
    category_id: input.category_id,
    city_id: business.city_id,
    locality_id: business.locality_id,
    title: input.title.trim(),
    slug: `${slugify(input.title)}-${id.slice(0, 6)}`,
    description: input.description.trim(),
    discount_type: input.discount_type,
    discount_value: Number(input.discount_value || 0),
    discount_label: formatDiscountLabel(
      input.discount_type,
      Number(input.discount_value || 0)
    ),
    original_price: input.original_price ?? null,
    offer_price: input.offer_price ?? null,
    banner_url: bannerUrl,
    start_date: new Date(input.start_date).toISOString(),
    end_date: new Date(input.end_date).toISOString(),
    terms: input.terms.trim(),
    redemption_instructions: input.redemption_instructions.trim(),
    workflow_status: status,
    rejection_reason: null,
    is_featured: false,
    is_trending: false,
    is_demo: false,
    views_count: 0,
    clicks_count: 0,
    favourites_count: 0,
    created_by: actor.id,
    approved_by: null,
    approved_at: null,
    created_at: now,
    updated_at: now,
  };

  db.offers.unshift(offer);
  db.offer_images.push({
    id: crypto.randomUUID(),
    offer_id: offer.id,
    image_url: bannerUrl,
    alt_text: offer.title,
    display_order: 0,
    created_at: now,
  });

  db.approval_history.unshift({
    id: crypto.randomUUID(),
    entity_type: 'offer',
    entity_id: offer.id,
    action: 'submitted',
    previous_status: null,
    new_status: status,
    reason: status === 'PENDING' ? 'Submitted for admin review' : 'Saved as draft',
    actor_id: actor.id,
    actor_name: actor.full_name,
    created_at: now,
  });

  if (status === 'PENDING') {
    const admins = db.users.filter(
      (u) => u.role === 'admin' || u.role === 'super_admin'
    );
    for (const admin of admins) {
      db.notifications.unshift({
        id: crypto.randomUUID(),
        user_id: admin.id,
        title: 'New Offer Pending Approval',
        message: `${business.name} submitted "${offer.title}" for review.`,
        type: 'approval',
        link: '/dashboard/admin?tab=approvals',
        is_read: false,
        created_at: now,
      });
    }
  }

  saveDb(db);
  return { offer };
}

export function moderateOfferByAdmin(
  admin: UserProfile,
  offerId: string,
  action: 'approve' | 'reject' | 'suspend' | 'feature' | 'unfeature',
  reason?: string
): { offer?: Offer; error?: string } {
  if (admin.role !== 'admin' && admin.role !== 'super_admin') {
    return { error: 'Forbidden: Only admins can moderate offers.' };
  }
  const db = getDb();
  const offer = db.offers.find((o) => o.id === offerId);
  if (!offer) return { error: 'Offer not found.' };

  const previousStatus = offer.workflow_status;
  const now = new Date().toISOString();

  if (action === 'approve') {
    offer.workflow_status = 'APPROVED';
    offer.rejection_reason = null;
    offer.approved_by = admin.id;
    offer.approved_at = now;
  } else if (action === 'reject') {
    if (!reason || reason.trim().length < 5) {
      return { error: 'A rejection reason (at least 5 characters) is required.' };
    }
    offer.workflow_status = 'REJECTED';
    offer.rejection_reason = reason.trim();
  } else if (action === 'suspend') {
    offer.workflow_status = 'SUSPENDED';
    offer.rejection_reason = reason?.trim() || 'Suspended by moderator';
  } else if (action === 'feature') {
    offer.is_featured = true;
  } else if (action === 'unfeature') {
    offer.is_featured = false;
  }

  offer.updated_at = now;

  db.approval_history.unshift({
    id: crypto.randomUUID(),
    entity_type: 'offer',
    entity_id: offer.id,
    action:
      action === 'approve'
        ? 'approved'
        : action === 'reject'
        ? 'rejected'
        : action === 'suspend'
        ? 'suspended'
        : 'featured',
    previous_status: previousStatus,
    new_status: offer.workflow_status,
    reason: reason?.trim() || null,
    actor_id: admin.id,
    actor_name: admin.full_name,
    created_at: now,
  });

  db.notifications.unshift({
    id: crypto.randomUUID(),
    user_id: offer.created_by,
    title:
      action === 'approve'
        ? 'Offer Approved!'
        : action === 'reject'
        ? 'Offer Rejected — Action Required'
        : action === 'suspend'
        ? 'Offer Suspended'
        : 'Offer Feature Status Updated',
    message:
      action === 'approve'
        ? `Your offer "${offer.title}" has been approved.`
        : action === 'reject'
        ? `Your offer "${offer.title}" was rejected: ${offer.rejection_reason}`
        : `Update applied to "${offer.title}".`,
    type: action === 'approve' ? 'success' : 'warning',
    link: '/dashboard/business',
    is_read: false,
    created_at: now,
  });

  appendAuditLog(db, admin, `OFFER_${action.toUpperCase()}`, 'offer', offer.id, {
    title: offer.title,
    reason: reason || null,
  });

  saveDb(db);
  return { offer };
}

export function moderateBusinessByAdmin(
  admin: UserProfile,
  businessId: string,
  status: BusinessVerificationStatus,
  reason?: string
): { business?: Business; error?: string } {
  if (admin.role !== 'admin' && admin.role !== 'super_admin') {
    return { error: 'Forbidden' };
  }
  const db = getDb();
  const biz = db.businesses.find((b) => b.id === businessId);
  if (!biz) return { error: 'Business not found.' };
  const prev = biz.verification_status;
  const now = new Date().toISOString();
  biz.verification_status = status;
  biz.rejection_reason = status === 'rejected' || status === 'suspended' ? reason?.trim() || null : null;
  biz.updated_at = now;

  db.approval_history.unshift({
    id: crypto.randomUUID(),
    entity_type: 'business',
    entity_id: biz.id,
    action: status === 'approved' ? 'approved' : status === 'rejected' ? 'rejected' : 'suspended',
    previous_status: prev,
    new_status: status,
    reason: reason?.trim() || null,
    actor_id: admin.id,
    actor_name: admin.full_name,
    created_at: now,
  });

  db.notifications.unshift({
    id: crypto.randomUUID(),
    user_id: biz.owner_id,
    title: `Business Verification: ${status.toUpperCase()}`,
    message:
      status === 'approved'
        ? `${biz.name} is now verified on LocalHub!`
        : `${biz.name} status changed to ${status}${reason ? `: ${reason}` : '.'}`,
    type: status === 'approved' ? 'success' : 'warning',
    link: '/dashboard/business',
    is_read: false,
    created_at: now,
  });

  appendAuditLog(db, admin, `BUSINESS_${status.toUpperCase()}`, 'business', biz.id, {
    name: biz.name,
  });

  saveDb(db);
  return { business: biz };
}
