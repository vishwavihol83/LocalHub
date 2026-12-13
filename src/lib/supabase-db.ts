import { createSupabaseServerClient } from './supabase/server';
import { createSupabaseAdminClient } from './supabase/admin';
import { calculateDistanceKm } from './geo';
import {
  computeOfferLifecycleStatus,
  formatDiscountLabel,
  isOfferPubliclyLive,
  isOfferPubliclyViewableOnDetail,
  slugify,
} from './lifecycle';
import type {
  AdminRoleRecord,
  AppNotification,
  ApprovalHistory,
  AuditLog,
  Business,
  BusinessVerificationStatus,
  BusinessView,
  Category,
  City,
  DiscountType,
  Locality,
  Offer,
  OfferImage,
  OfferReport,
  OfferView,
  OfferWorkflowStatus,
  PlatformSetting,
  UserProfile,
  UserRole,
} from './types';
import type { OfferQueryParams } from './store';

async function getPublicClient() {
  return createSupabaseServerClient();
}

async function getPrivilegedClient() {
  return createSupabaseAdminClient() || (await createSupabaseServerClient());
}

function logSupabaseError(
  context: string,
  error: {
    code?: string;
    message?: string;
    details?: string;
    hint?: string;
  } | null | undefined
) {
  if (!error) return;
  console.error(`[LocalHub Supabase] ${context}`, {
    code: error.code || null,
    message: error.message || 'Unknown error',
    details: error.details || null,
    hint: error.hint || null,
  });
}

function mapOfferView(
  offer: Offer,
  maps: {
    businesses: Map<string, Business>;
    categories: Map<string, Category>;
    cities: Map<string, City>;
    localities: Map<string, Locality>;
    imagesByOffer: Map<string, OfferImage[]>;
    favSet: Set<string>;
  },
  opts?: { fromLat?: number | null; fromLng?: number | null }
): OfferView | null {
  const business = maps.businesses.get(offer.business_id);
  const category = maps.categories.get(offer.category_id);
  const city = maps.cities.get(offer.city_id);
  if (!business || !category || !city) return null;

  const locality = offer.locality_id
    ? maps.localities.get(offer.locality_id) ?? null
    : null;
  const images = maps.imagesByOffer.get(offer.id) || [];

  const targetLat = business.latitude ?? locality?.latitude ?? null;
  const targetLng = business.longitude ?? locality?.longitude ?? null;
  const distance_km = calculateDistanceKm(
    opts?.fromLat,
    opts?.fromLng,
    targetLat,
    targetLng
  );

  return {
    ...offer,
    discount_value: Number(offer.discount_value),
    original_price:
      offer.original_price !== null ? Number(offer.original_price) : null,
    offer_price: offer.offer_price !== null ? Number(offer.offer_price) : null,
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
    is_favourited: maps.favSet.has(offer.id),
  };
}

async function fetchOfferRelations(
  userId?: string | null,
  usePrivileged = false
) {
  const client = usePrivileged
    ? await getPrivilegedClient()
    : await getPublicClient();
  const [bizRes, catRes, cityRes, locRes, imgRes, favRes] = await Promise.all([
    client.from('businesses').select('*'),
    client.from('categories').select('*').order('display_order'),
    client.from('cities').select('*').order('display_order'),
    client.from('localities').select('*'),
    client.from('offer_images').select('*').order('display_order'),
    userId
      ? client.from('favourites').select('offer_id').eq('user_id', userId)
      : Promise.resolve({ data: [] as Array<{ offer_id: string }>, error: null }),
  ]);

  logSupabaseError('fetchOfferRelations.businesses', bizRes.error);
  logSupabaseError('fetchOfferRelations.categories', catRes.error);
  logSupabaseError('fetchOfferRelations.cities', cityRes.error);
  logSupabaseError('fetchOfferRelations.localities', locRes.error);
  logSupabaseError('fetchOfferRelations.offer_images', imgRes.error);
  logSupabaseError('fetchOfferRelations.favourites', favRes.error);

  const businesses = new Map<string, Business>();
  for (const b of (bizRes.data || []) as Business[]) businesses.set(b.id, b);

  const categories = new Map<string, Category>();
  for (const c of (catRes.data || []) as Category[]) categories.set(c.id, c);

  const cities = new Map<string, City>();
  for (const c of (cityRes.data || []) as City[]) cities.set(c.id, c);

  const localities = new Map<string, Locality>();
  for (const l of (locRes.data || []) as Locality[]) localities.set(l.id, l);

  const imagesByOffer = new Map<string, OfferImage[]>();
  for (const img of (imgRes.data || []) as OfferImage[]) {
    const arr = imagesByOffer.get(img.offer_id) || [];
    arr.push(img);
    imagesByOffer.set(img.offer_id, arr);
  }

  const favSet = new Set<string>(
    ((favRes.data || []) as Array<{ offer_id: string }>).map((f) => f.offer_id)
  );

  return { businesses, categories, cities, localities, imagesByOffer, favSet };
}

export async function sbListLocations(includeInactive = false) {
  const client = includeInactive
    ? await getPrivilegedClient()
    : await getPublicClient();
  let citiesQuery = client.from('cities').select('*').order('display_order');
  let locQuery = client.from('localities').select('*');
  let catQuery = client.from('categories').select('*').order('display_order');

  if (!includeInactive) {
    citiesQuery = citiesQuery.eq('is_active', true);
    locQuery = locQuery.eq('is_active', true);
    catQuery = catQuery.eq('is_active', true);
  }

  const [citiesRes, locRes, catRes] = await Promise.all([
    citiesQuery,
    locQuery,
    catQuery,
  ]);

  logSupabaseError('sbListLocations.cities', citiesRes.error);
  logSupabaseError('sbListLocations.localities', locRes.error);
  logSupabaseError('sbListLocations.categories', catRes.error);

  return {
    cities: (citiesRes.data || []) as City[],
    localities: (locRes.data || []) as Locality[],
    categories: (catRes.data || []) as Category[],
  };
}

export async function sbQueryPublicLiveOffers(
  params: OfferQueryParams = {}
): Promise<OfferView[]> {
  const client = await getPublicClient();
  const [offersRes, maps] = await Promise.all([
    client.from('offers').select('*').eq('workflow_status', 'APPROVED'),
    fetchOfferRelations(params.userId, false),
  ]);

  logSupabaseError('sbQueryPublicLiveOffers.offers', offersRes.error);

  const now = new Date();
  const q = params.search?.trim().toLowerCase() || '';
  const results: OfferView[] = [];

  for (const rawOffer of (offersRes.data || []) as Offer[]) {
    const biz = maps.businesses.get(rawOffer.business_id);
    if (!biz) continue;
    if (!isOfferPubliclyLive(rawOffer, biz.verification_status, now)) continue;

    const enriched = mapOfferView(rawOffer, maps, {
      fromLat: params.fromLat,
      fromLng: params.fromLng,
    });
    if (!enriched) continue;

    if (params.citySlug && params.citySlug !== 'all' && enriched.city.slug !== params.citySlug) {
      continue;
    }
    if (
      params.localitySlug &&
      params.localitySlug !== 'all' &&
      enriched.locality?.slug !== params.localitySlug
    ) {
      continue;
    }
    if (
      params.categorySlug &&
      params.categorySlug !== 'all' &&
      enriched.category.slug !== params.categorySlug
    ) {
      continue;
    }
    if (typeof params.minDiscount === 'number' && params.minDiscount > 0) {
      if (enriched.discount_type === 'percentage') {
        if (enriched.discount_value < params.minDiscount) continue;
      } else if (enriched.original_price && enriched.offer_price !== null) {
        const eff =
          ((enriched.original_price - enriched.offer_price) /
            enriched.original_price) *
          100;
        if (eff < params.minDiscount) continue;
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
      enriched.distance_km !== null &&
      enriched.distance_km > params.radiusKm
    ) {
      continue;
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
      results.sort((a, b) => b.discount_value - a.discount_value);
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

export async function sbGetPublicOfferDetail(
  slugOrId: string,
  opts?: {
    fromLat?: number | null;
    fromLng?: number | null;
    userId?: string | null;
    includeInternal?: boolean;
  }
): Promise<OfferView | null> {
  const client = opts?.includeInternal
    ? await getPrivilegedClient()
    : await getPublicClient();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      slugOrId
    );
  const offerRes = await client
    .from('offers')
    .select('*')
    .eq(isUuid ? 'id' : 'slug', slugOrId)
    .maybeSingle();

  logSupabaseError('sbGetPublicOfferDetail.offer', offerRes.error);

  const offer = offerRes.data as Offer | null;
  if (!offer) return null;

  const maps = await fetchOfferRelations(opts?.userId, Boolean(opts?.includeInternal));
  const biz = maps.businesses.get(offer.business_id);
  if (!biz) return null;

  if (
    !opts?.includeInternal &&
    !isOfferPubliclyViewableOnDetail(offer, biz.verification_status)
  ) {
    return null;
  }

  return mapOfferView(offer, maps, opts);
}

export async function sbIncrementOfferView(
  offerId: string,
  userId?: string | null
) {
  const admin = createSupabaseAdminClient();
  if (admin) {
    const { data: curr } = await admin
      .from('offers')
      .select('views_count')
      .eq('id', offerId)
      .maybeSingle();
    if (curr) {
      await admin
        .from('offers')
        .update({ views_count: (curr.views_count || 0) + 1 })
        .eq('id', offerId);
    }
  }

  if (userId) {
    const supabase = await createSupabaseServerClient();
    await supabase.from('recently_viewed').upsert(
      {
        user_id: userId,
        offer_id: offerId,
        viewed_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,offer_id' }
    );
  }
}

export async function sbListPublicBusinesses(opts?: {
  citySlug?: string;
  categorySlug?: string;
  search?: string;
  fromLat?: number | null;
  fromLng?: number | null;
}): Promise<BusinessView[]> {
  const client = await getPublicClient();
  const [offersRes, maps] = await Promise.all([
    client.from('offers').select('*'),
    fetchOfferRelations(null, false),
  ]);

  logSupabaseError('sbListPublicBusinesses.offers', offersRes.error);

  const offers = (offersRes.data || []) as Offer[];
  const q = opts?.search?.trim().toLowerCase() || '';
  const results: BusinessView[] = [];

  for (const b of maps.businesses.values()) {
    if (b.verification_status !== 'approved') continue;
    const city = maps.cities.get(b.city_id);
    if (!city) continue;
    const category = b.category_id
      ? maps.categories.get(b.category_id) ?? null
      : null;
    const locality = b.locality_id
      ? maps.localities.get(b.locality_id) ?? null
      : null;

    if (opts?.citySlug && opts.citySlug !== 'all' && city.slug !== opts.citySlug) {
      continue;
    }
    if (
      opts?.categorySlug &&
      opts.categorySlug !== 'all' &&
      category?.slug !== opts.categorySlug
    ) {
      continue;
    }
    if (q) {
      const hay = `${b.name} ${b.description} ${b.address_line} ${
        locality?.name || ''
      }`.toLowerCase();
      if (!hay.includes(q)) continue;
    }

    const bizOffers = offers.filter((o) => o.business_id === b.id);
    const liveCount = bizOffers.filter((o) =>
      isOfferPubliclyLive(o, b.verification_status)
    ).length;

    results.push({
      ...b,
      category,
      city,
      locality,
      live_offers_count: liveCount,
      total_offers_count: bizOffers.length,
      distance_km: calculateDistanceKm(
        opts?.fromLat,
        opts?.fromLng,
        b.latitude ?? locality?.latitude ?? null,
        b.longitude ?? locality?.longitude ?? null
      ),
    });
  }

  return results.sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
}

export async function sbGetPublicBusinessDetail(
  slugOrId: string,
  opts?: { fromLat?: number | null; fromLng?: number | null; userId?: string | null }
): Promise<{ business: BusinessView; offers: OfferView[] } | null> {
  const client = await getPublicClient();
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      slugOrId
    );

  const bizRes = await client
    .from('businesses')
    .select('*')
    .eq(isUuid ? 'id' : 'slug', slugOrId)
    .eq('verification_status', 'approved')
    .maybeSingle();

  logSupabaseError('sbGetPublicBusinessDetail.business', bizRes.error);

  const b = bizRes.data as Business | null;
  if (!b) return null;

  const [offersRes, maps] = await Promise.all([
    client.from('offers').select('*').eq('business_id', b.id),
    fetchOfferRelations(opts?.userId, false),
  ]);

  logSupabaseError('sbGetPublicBusinessDetail.offers', offersRes.error);

  const city = maps.cities.get(b.city_id);
  if (!city) return null;
  const category = b.category_id
    ? maps.categories.get(b.category_id) ?? null
    : null;
  const locality = b.locality_id
    ? maps.localities.get(b.locality_id) ?? null
    : null;

  const rawOffers = (offersRes.data || []) as Offer[];
  const liveCount = rawOffers.filter((o) =>
    isOfferPubliclyLive(o, b.verification_status)
  ).length;

  const business: BusinessView = {
    ...b,
    category,
    city,
    locality,
    live_offers_count: liveCount,
    total_offers_count: rawOffers.length,
    distance_km: calculateDistanceKm(
      opts?.fromLat,
      opts?.fromLng,
      b.latitude ?? locality?.latitude ?? null,
      b.longitude ?? locality?.longitude ?? null
    ),
  };

  const offers = rawOffers
    .filter((o) => isOfferPubliclyViewableOnDetail(o, b.verification_status))
    .map((o) => mapOfferView(o, maps, opts))
    .filter((x): x is OfferView => Boolean(x));

  return { business, offers };
}

export async function sbListFavourites(userId: string): Promise<OfferView[]> {
  const supabase = await createSupabaseServerClient();
  const { data: favRows, error: favErr } = await supabase
    .from('favourites')
    .select('offer_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  logSupabaseError('sbListFavourites.favourites', favErr);

  const offerIds = ((favRows || []) as Array<{ offer_id: string }>).map(
    (r) => r.offer_id
  );
  if (offerIds.length === 0) return [];

  const [offersRes, maps] = await Promise.all([
    supabase.from('offers').select('*').in('id', offerIds),
    fetchOfferRelations(userId, false),
  ]);

  logSupabaseError('sbListFavourites.offers', offersRes.error);

  const offerMap = new Map<string, Offer>();
  for (const o of (offersRes.data || []) as Offer[]) offerMap.set(o.id, o);

  return offerIds
    .map((id) => offerMap.get(id))
    .filter((o): o is Offer => Boolean(o))
    .map((o) => mapOfferView(o, maps))
    .filter((x): x is OfferView => Boolean(x));
}

export async function sbToggleFavourite(
  userId: string,
  offerId: string
): Promise<{ favourited: boolean; count: number }> {
  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase
    .from('favourites')
    .select('id')
    .eq('user_id', userId)
    .eq('offer_id', offerId)
    .maybeSingle();

  let favourited = false;
  if (existing) {
    await supabase.from('favourites').delete().eq('id', existing.id);
    favourited = false;
  } else {
    await supabase
      .from('favourites')
      .insert({ user_id: userId, offer_id: offerId });
    favourited = true;
  }

  const admin = createSupabaseAdminClient();
  let count = 0;
  if (admin) {
    const { count: favCount } = await admin
      .from('favourites')
      .select('*', { count: 'exact', head: true })
      .eq('offer_id', offerId);
    count = favCount || 0;
    await admin
      .from('offers')
      .update({ favourites_count: count })
      .eq('id', offerId);
  }

  return { favourited, count };
}

export async function sbGetCustomerDashboard(userId: string) {
  const supabase = await createSupabaseServerClient();
  const [favourites, recentRes, reportsRes, notifsRes, maps] = await Promise.all([
    sbListFavourites(userId),
    supabase
      .from('recently_viewed')
      .select('offer_id')
      .eq('user_id', userId)
      .order('viewed_at', { ascending: false })
      .limit(20),
    supabase
      .from('reports')
      .select('*')
      .eq('reporter_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    fetchOfferRelations(userId, false),
  ]);

  logSupabaseError('sbGetCustomerDashboard.recently_viewed', recentRes.error);
  logSupabaseError('sbGetCustomerDashboard.reports', reportsRes.error);
  logSupabaseError('sbGetCustomerDashboard.notifications', notifsRes.error);

  const recentIds = ((recentRes.data || []) as Array<{ offer_id: string }>).map(
    (r) => r.offer_id
  );
  let recentlyViewed: OfferView[] = [];
  if (recentIds.length > 0) {
    const { data: recentOffers } = await supabase
      .from('offers')
      .select('*')
      .in('id', recentIds);
    const byId = new Map<string, Offer>();
    for (const o of (recentOffers || []) as Offer[]) byId.set(o.id, o);
    recentlyViewed = recentIds
      .map((id) => byId.get(id))
      .filter((o): o is Offer => Boolean(o))
      .map((o) => mapOfferView(o, maps))
      .filter((x): x is OfferView => Boolean(x));
  }

  const rawReports = (reportsRes.data || []) as OfferReport[];
  const reportOfferIds = Array.from(new Set(rawReports.map((r) => r.offer_id)));
  const offerLookup = new Map<string, { title: string; slug: string }>();
  if (reportOfferIds.length > 0) {
    const { data: ro } = await supabase
      .from('offers')
      .select('id, title, slug')
      .in('id', reportOfferIds);
    for (const item of (ro || []) as Array<{
      id: string;
      title: string;
      slug: string;
    }>) {
      offerLookup.set(item.id, item);
    }
  }

  const reports = rawReports.map((r) => ({
    ...r,
    offer_title: offerLookup.get(r.offer_id)?.title || 'Offer',
    offer_slug: offerLookup.get(r.offer_id)?.slug || r.offer_id,
  }));

  return {
    favourites,
    recentlyViewed,
    reports,
    notifications: (notifsRes.data || []) as AppNotification[],
  };
}

export async function sbGetBusinessDashboard(user: UserProfile) {
  const supabase = await createSupabaseServerClient();
  const [bizRes, offersRes, notifsRes, locData, maps] = await Promise.all([
    supabase
      .from('businesses')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('offers')
      .select('*')
      .eq('created_by', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    sbListLocations(false),
    fetchOfferRelations(user.id, false),
  ]);

  logSupabaseError('sbGetBusinessDashboard.businesses', bizRes.error);
  logSupabaseError('sbGetBusinessDashboard.offers', offersRes.error);
  logSupabaseError('sbGetBusinessDashboard.notifications', notifsRes.error);

  const rawBusinesses = (bizRes.data || []) as Business[];
  const rawOffers = (offersRes.data || []) as Offer[];

  const businesses: BusinessView[] = rawBusinesses.map((b) => {
    const city = maps.cities.get(b.city_id) || locData.cities[0];
    const category = b.category_id
      ? maps.categories.get(b.category_id) ?? null
      : null;
    const locality = b.locality_id
      ? maps.localities.get(b.locality_id) ?? null
      : null;
    const bizOffers = rawOffers.filter((o) => o.business_id === b.id);
    return {
      ...b,
      category,
      city,
      locality,
      live_offers_count: bizOffers.filter((o) =>
        isOfferPubliclyLive(o, b.verification_status)
      ).length,
      total_offers_count: bizOffers.length,
      distance_km: null,
    };
  });

  const offers = rawOffers
    .map((o) => mapOfferView(o, maps))
    .filter((x): x is OfferView => Boolean(x));

  const offerIds = offers.map((o) => o.id);
  let approvalHistory: ApprovalHistory[] = [];
  if (offerIds.length > 0) {
    const { data: hist } = await supabase
      .from('approval_history')
      .select('*')
      .in('entity_id', offerIds)
      .order('created_at', { ascending: false });
    approvalHistory = (hist || []) as ApprovalHistory[];
  }

  return {
    user,
    businesses,
    offers,
    notifications: (notifsRes.data || []) as AppNotification[],
    approvalHistory,
    cities: locData.cities,
    localities: locData.localities,
    categories: locData.categories,
  };
}

export async function sbCreateOffer(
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
): Promise<{ offer?: Offer; error?: string }> {
  const supabase = await createSupabaseServerClient();
  const { data: biz } = await supabase
    .from('businesses')
    .select('*')
    .eq('id', input.business_id)
    .maybeSingle();

  if (!biz) return { error: 'Business not found.' };
  const business = biz as Business;
  if (
    business.owner_id !== actor.id &&
    actor.role !== 'admin' &&
    actor.role !== 'super_admin'
  ) {
    return { error: 'You do not have permission to submit offers for this business.' };
  }

  const status: OfferWorkflowStatus = input.save_as_draft ? 'DRAFT' : 'PENDING';
  const slug = `${slugify(input.title)}-${Math.random().toString(36).slice(2, 8)}`;

  const { data: cat } = await supabase
    .from('categories')
    .select('slug')
    .eq('id', input.category_id)
    .maybeSingle();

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
    (cat?.slug ? defaultBannerMap[cat.slug] : undefined) ||
    '/banners/dining.svg';

  const { data: inserted, error } = await supabase
    .from('offers')
    .insert({
      business_id: business.id,
      category_id: input.category_id,
      city_id: business.city_id,
      locality_id: business.locality_id,
      title: input.title.trim(),
      slug,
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
      is_featured: false,
      is_trending: false,
      is_demo: false,
      created_by: actor.id,
    })
    .select('*')
    .single();

  if (error || !inserted) {
    return { error: error?.message || 'Failed to create offer.' };
  }

  const offer = inserted as Offer;
  await supabase.from('offer_images').insert({
    offer_id: offer.id,
    image_url: bannerUrl,
    alt_text: offer.title,
    display_order: 0,
  });

  await supabase.from('approval_history').insert({
    entity_type: 'offer',
    entity_id: offer.id,
    action: 'submitted',
    previous_status: null,
    new_status: status,
    reason: status === 'PENDING' ? 'Submitted for admin review' : 'Saved as draft',
    actor_id: actor.id,
  });

  if (status === 'PENDING') {
    const admin = createSupabaseAdminClient();
    if (admin) {
      const { data: admins } = await admin
        .from('profiles')
        .select('id')
        .in('role', ['admin', 'super_admin']);
      for (const a of admins || []) {
        await admin.from('notifications').insert({
          user_id: a.id,
          title: 'New Offer Pending Approval',
          message: `${business.name} submitted "${offer.title}" for review.`,
          type: 'approval',
          link: '/dashboard/admin?tab=approvals',
        });
      }
    }
  }

  return { offer };
}

export async function sbGetAdminOverview(user: UserProfile) {
  const client = await getPrivilegedClient();
  const [
    offersRes,
    usersRes,
    reportsRes,
    histRes,
    rolesRes,
    auditRes,
    settingsRes,
    locData,
    maps,
  ] = await Promise.all([
    client.from('offers').select('*').order('created_at', { ascending: false }),
    client.from('profiles').select('*').order('created_at', { ascending: false }),
    client.from('reports').select('*').order('created_at', { ascending: false }),
    client
      .from('approval_history')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100),
    client.from('admin_roles').select('*'),
    client
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100),
    client.from('platform_settings').select('*'),
    sbListLocations(true),
    fetchOfferRelations(user.id, true),
  ]);

  logSupabaseError('sbGetAdminOverview.offers', offersRes.error);
  logSupabaseError('sbGetAdminOverview.profiles', usersRes.error);
  logSupabaseError('sbGetAdminOverview.reports', reportsRes.error);
  logSupabaseError('sbGetAdminOverview.approval_history', histRes.error);
  logSupabaseError('sbGetAdminOverview.admin_roles', rolesRes.error);
  logSupabaseError('sbGetAdminOverview.audit_logs', auditRes.error);
  logSupabaseError('sbGetAdminOverview.platform_settings', settingsRes.error);

  const rawOffers = (offersRes.data || []) as Offer[];
  const offers = rawOffers
    .map((o) => mapOfferView(o, maps))
    .filter((x): x is OfferView => Boolean(x));

  const businesses: BusinessView[] = Array.from(maps.businesses.values()).map(
    (b) => {
      const city = maps.cities.get(b.city_id) || locData.cities[0];
      const category = b.category_id
        ? maps.categories.get(b.category_id) ?? null
        : null;
      const locality = b.locality_id
        ? maps.localities.get(b.locality_id) ?? null
        : null;
      const bizOffers = rawOffers.filter((o) => o.business_id === b.id);
      return {
        ...b,
        category,
        city,
        locality,
        live_offers_count: bizOffers.filter((o) =>
          isOfferPubliclyLive(o, b.verification_status)
        ).length,
        total_offers_count: bizOffers.length,
        distance_km: null,
      };
    }
  );

  const users = (usersRes.data || []) as UserProfile[];
  const userMap = new Map(users.map((u) => [u.id, u]));
  const offerMap = new Map(rawOffers.map((o) => [o.id, o]));

  const reports = ((reportsRes.data || []) as OfferReport[]).map((r) => ({
    ...r,
    offer_title: offerMap.get(r.offer_id)?.title || 'Offer',
    reporter_name: userMap.get(r.reporter_id)?.full_name || 'User',
  }));

  const approvalHistory = ((histRes.data || []) as ApprovalHistory[]).map(
    (h) => ({
      ...h,
      actor_name: userMap.get(h.actor_id)?.full_name || 'Moderator',
    })
  );

  return {
    user,
    offers,
    businesses,
    users,
    categories: locData.categories,
    reports,
    approvalHistory,
    cities: locData.cities,
    localities: locData.localities,
    adminRoles: (rolesRes.data || []) as AdminRoleRecord[],
    auditLogs: (auditRes.data || []) as AuditLog[],
    platformSettings: (settingsRes.data || []) as PlatformSetting[],
  };
}

export async function sbModerateOffer(
  adminUser: UserProfile,
  offerId: string,
  action: 'approve' | 'reject' | 'suspend' | 'feature' | 'unfeature',
  reason?: string
): Promise<{ offer?: Offer; error?: string }> {
  if (adminUser.role !== 'admin' && adminUser.role !== 'super_admin') {
    return { error: 'Forbidden: Only admins can moderate offers.' };
  }

  const client = await getPrivilegedClient();
  const { data: existing } = await client
    .from('offers')
    .select('*')
    .eq('id', offerId)
    .maybeSingle();

  if (!existing) return { error: 'Offer not found.' };
  const offer = existing as Offer;
  const now = new Date().toISOString();

  const patch: Partial<Offer> = {};
  if (action === 'approve') {
    patch.workflow_status = 'APPROVED';
    patch.rejection_reason = null;
    patch.approved_by = adminUser.id;
    patch.approved_at = now;
  } else if (action === 'reject') {
    if (!reason || reason.trim().length < 5) {
      return { error: 'A rejection reason (at least 5 characters) is required.' };
    }
    patch.workflow_status = 'REJECTED';
    patch.rejection_reason = reason.trim();
  } else if (action === 'suspend') {
    patch.workflow_status = 'SUSPENDED';
    patch.rejection_reason = reason?.trim() || 'Suspended by moderator';
  } else if (action === 'feature') {
    patch.is_featured = true;
  } else if (action === 'unfeature') {
    patch.is_featured = false;
  }

  const { data: updated, error } = await client
    .from('offers')
    .update(patch)
    .eq('id', offerId)
    .select('*')
    .single();

  if (error || !updated) {
    return { error: error?.message || 'Unable to update offer.' };
  }

  await client.from('approval_history').insert({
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
    previous_status: offer.workflow_status,
    new_status: (updated as Offer).workflow_status,
    reason: reason?.trim() || null,
    actor_id: adminUser.id,
  });

  await client.from('notifications').insert({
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
        ? `Your offer "${offer.title}" was rejected: ${patch.rejection_reason}`
        : `Update applied to "${offer.title}".`,
    type: action === 'approve' ? 'success' : 'warning',
    link: '/dashboard/business',
  });

  await client.from('audit_logs').insert({
    actor_id: adminUser.id,
    actor_email: adminUser.email,
    actor_role: adminUser.role,
    action: `OFFER_${action.toUpperCase()}`,
    resource_type: 'offer',
    resource_id: offer.id,
    metadata: { title: offer.title, reason: reason || null },
  });

  return { offer: updated as Offer };
}

export async function sbModerateBusiness(
  adminUser: UserProfile,
  businessId: string,
  status: BusinessVerificationStatus,
  reason?: string
): Promise<{ business?: Business; error?: string }> {
  if (adminUser.role !== 'admin' && adminUser.role !== 'super_admin') {
    return { error: 'Forbidden' };
  }
  const client = await getPrivilegedClient();
  const { data: existing } = await client
    .from('businesses')
    .select('*')
    .eq('id', businessId)
    .maybeSingle();

  if (!existing) return { error: 'Business not found.' };
  const biz = existing as Business;

  const { data: updated, error } = await client
    .from('businesses')
    .update({
      verification_status: status,
      rejection_reason:
        status === 'rejected' || status === 'suspended'
          ? reason?.trim() || null
          : null,
    })
    .eq('id', businessId)
    .select('*')
    .single();

  if (error || !updated) {
    return { error: error?.message || 'Unable to update business.' };
  }

  await client.from('approval_history').insert({
    entity_type: 'business',
    entity_id: biz.id,
    action:
      status === 'approved'
        ? 'approved'
        : status === 'rejected'
        ? 'rejected'
        : 'suspended',
    previous_status: biz.verification_status,
    new_status: status,
    reason: reason?.trim() || null,
    actor_id: adminUser.id,
  });

  await client.from('notifications').insert({
    user_id: biz.owner_id,
    title: `Business Verification: ${status.toUpperCase()}`,
    message:
      status === 'approved'
        ? `${biz.name} is now verified on LocalHub!`
        : `${biz.name} status changed to ${status}${reason ? `: ${reason}` : '.'}`,
    type: status === 'approved' ? 'success' : 'warning',
    link: '/dashboard/business',
  });

  await client.from('audit_logs').insert({
    actor_id: adminUser.id,
    actor_email: adminUser.email,
    actor_role: adminUser.role,
    action: `BUSINESS_${status.toUpperCase()}`,
    resource_type: 'business',
    resource_id: biz.id,
    metadata: { name: biz.name },
  });

  return { business: updated as Business };
}

export async function sbUpdateUserRole(
  actor: UserProfile,
  userId: string,
  role: UserRole
) {
  const client = await getPrivilegedClient();
  const { data: prev } = await client
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();
  if (!prev) return { error: 'User not found.' };

  const { data: updated, error } = await client
    .from('profiles')
    .update({ role })
    .eq('id', userId)
    .select('*')
    .single();

  if (error) return { error: error.message };

  await client.from('audit_logs').insert({
    actor_id: actor.id,
    actor_email: actor.email,
    actor_role: actor.role,
    action: 'USER_ROLE_CHANGED',
    resource_type: 'profile',
    resource_id: userId,
    metadata: { previous_role: prev.role, new_role: role },
  });

  return { user: updated as UserProfile };
}
