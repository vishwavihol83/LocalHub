import { isSupabaseConfigured } from './env';
import {
  getDb,
  getPublicBusinessDetail,
  getPublicOfferDetail,
  incrementOfferView,
  listPublicBusinesses,
  queryPublicLiveOffers,
  type OfferQueryParams,
} from './store';
import {
  sbGetPublicBusinessDetail,
  sbGetPublicOfferDetail,
  sbIncrementOfferView,
  sbListLocations,
  sbListPublicBusinesses,
  sbQueryPublicLiveOffers,
} from './supabase-db';
import type { BusinessView, Category, City, Locality, OfferView } from './types';

export async function getLocationsData(includeInactive = false): Promise<{
  cities: City[];
  localities: Locality[];
  categories: Category[];
}> {
  if (isSupabaseConfigured()) {
    return sbListLocations(includeInactive);
  }
  const db = getDb();
  return {
    cities: db.cities
      .filter((c) => includeInactive || c.is_active)
      .sort((a, b) => a.display_order - b.display_order),
    localities: db.localities.filter((l) => includeInactive || l.is_active),
    categories: db.categories
      .filter((c) => includeInactive || c.is_active)
      .sort((a, b) => a.display_order - b.display_order),
  };
}

export async function fetchPublicLiveOffers(
  params: OfferQueryParams = {}
): Promise<OfferView[]> {
  if (isSupabaseConfigured()) {
    return sbQueryPublicLiveOffers(params);
  }
  return queryPublicLiveOffers(params);
}

export async function fetchPublicOfferDetail(
  slugOrId: string,
  opts?: {
    fromLat?: number | null;
    fromLng?: number | null;
    userId?: string | null;
    includeInternal?: boolean;
  }
): Promise<OfferView | null> {
  if (isSupabaseConfigured()) {
    return sbGetPublicOfferDetail(slugOrId, opts);
  }
  return getPublicOfferDetail(slugOrId, opts);
}

export async function trackOfferView(
  offerId: string,
  userId?: string | null
): Promise<void> {
  if (isSupabaseConfigured()) {
    await sbIncrementOfferView(offerId, userId);
    return;
  }
  incrementOfferView(offerId, userId);
}

export async function fetchPublicBusinesses(opts?: {
  citySlug?: string;
  categorySlug?: string;
  search?: string;
  fromLat?: number | null;
  fromLng?: number | null;
}): Promise<BusinessView[]> {
  if (isSupabaseConfigured()) {
    return sbListPublicBusinesses(opts);
  }
  return listPublicBusinesses(opts);
}

export async function fetchPublicBusinessDetail(
  slugOrId: string,
  opts?: { fromLat?: number | null; fromLng?: number | null; userId?: string | null }
): Promise<{ business: BusinessView; offers: OfferView[] } | null> {
  if (isSupabaseConfigured()) {
    return sbGetPublicBusinessDetail(slugOrId, opts);
  }
  return getPublicBusinessDetail(slugOrId, opts);
}
