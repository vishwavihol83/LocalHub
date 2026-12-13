import { NextResponse } from 'next/server';
import { getAuthenticatedUser, requireRole } from '@/lib/auth-server';
import { validateOfferSubmission } from '@/lib/lifecycle';
import {
  createBusinessOffer,
  getDb,
  queryPublicLiveOffers,
} from '@/lib/store';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const user = await getAuthenticatedUser();

  const citySlug = searchParams.get('city') || undefined;
  const localitySlug = searchParams.get('locality') || undefined;
  const categorySlug = searchParams.get('category') || undefined;
  const search = searchParams.get('q') || undefined;
  const minDiscount = searchParams.get('minDiscount')
    ? Number(searchParams.get('minDiscount'))
    : undefined;
  const maxPrice = searchParams.get('maxPrice')
    ? Number(searchParams.get('maxPrice'))
    : undefined;
  const radiusKm = searchParams.get('radius')
    ? Number(searchParams.get('radius'))
    : undefined;
  const fromLat = searchParams.get('lat')
    ? Number(searchParams.get('lat'))
    : undefined;
  const fromLng = searchParams.get('lng')
    ? Number(searchParams.get('lng'))
    : undefined;
  const sort = (searchParams.get('sort') || 'trending') as
    | 'trending'
    | 'newest'
    | 'nearest'
    | 'highest_discount'
    | 'ending_soon';

  const offers = queryPublicLiveOffers({
    citySlug,
    localitySlug,
    categorySlug,
    search,
    minDiscount,
    maxPrice,
    radiusKm,
    fromLat,
    fromLng,
    sort,
    userId: user?.id || null,
  });

  if (searchParams.get('suggest') === '1') {
    const db = getDb();
    const q = (search || '').trim().toLowerCase();
    const offerSuggestions = offers.slice(0, 5).map((o) => ({
      type: 'offer' as const,
      id: o.id,
      slug: o.slug,
      label: o.title,
      sublabel: `${o.business.name} • ${o.discount_label}`,
    }));
    const businessSuggestions = db.businesses
      .filter(
        (b) =>
          b.verification_status === 'approved' &&
          (!q || b.name.toLowerCase().includes(q))
      )
      .slice(0, 3)
      .map((b) => ({
        type: 'business' as const,
        id: b.id,
        slug: b.slug,
        label: b.name,
        sublabel: 'Verified Business',
      }));
    const categorySuggestions = db.categories
      .filter((c) => c.is_active && (!q || c.name.toLowerCase().includes(q)))
      .slice(0, 3)
      .map((c) => ({
        type: 'category' as const,
        id: c.id,
        slug: c.slug,
        label: c.name,
        sublabel: 'Category',
      }));

    return NextResponse.json({
      suggestions: [
        ...offerSuggestions,
        ...businessSuggestions,
        ...categorySuggestions,
      ],
    });
  }

  return NextResponse.json({ offers, total: offers.length });
}

export async function POST(request: Request) {
  const auth = await requireRole(['business_owner', 'admin', 'super_admin']);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const validationError = validateOfferSubmission(body);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    const result = createBusinessOffer(auth.user, {
      business_id: String(body.business_id || ''),
      title: String(body.title),
      description: String(body.description),
      category_id: String(body.category_id),
      discount_type: body.discount_type,
      discount_value: Number(body.discount_value || 0),
      original_price:
        body.original_price !== null &&
        body.original_price !== undefined &&
        body.original_price !== ''
          ? Number(body.original_price)
          : null,
      offer_price:
        body.offer_price !== null &&
        body.offer_price !== undefined &&
        body.offer_price !== ''
          ? Number(body.offer_price)
          : null,
      banner_url: body.banner_url ? String(body.banner_url) : null,
      start_date: String(body.start_date),
      end_date: String(body.end_date),
      terms: String(body.terms),
      redemption_instructions: String(body.redemption_instructions),
      save_as_draft: Boolean(body.save_as_draft),
    });

    if (result.error || !result.offer) {
      return NextResponse.json(
        { error: result.error || 'Failed to create offer.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ offer: result.offer }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Invalid offer submission payload.' },
      { status: 400 }
    );
  }
}
