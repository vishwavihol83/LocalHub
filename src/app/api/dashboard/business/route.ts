import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-server';
import { isSupabaseConfigured } from '@/lib/env';
import { sbGetBusinessDashboard } from '@/lib/supabase-db';
import { enrichBusiness, enrichOffer, getDb } from '@/lib/store';

export async function GET() {
  const auth = await requireRole(['business_owner', 'admin', 'super_admin']);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (isSupabaseConfigured()) {
    const data = await sbGetBusinessDashboard(auth.user);
    return NextResponse.json(data);
  }

  const db = getDb();
  const ownedBusinesses = db.businesses
    .filter(
      (b) =>
        b.owner_id === auth.user.id ||
        db.business_members.some(
          (m) => m.business_id === b.id && m.user_id === auth.user.id
        )
    )
    .map((b) => enrichBusiness(b, db))
    .filter(Boolean);

  const ownedBizIds = new Set(
    ownedBusinesses.map((b) => (b as { id: string }).id)
  );

  const offers = db.offers
    .filter(
      (o) => ownedBizIds.has(o.business_id) || o.created_by === auth.user.id
    )
    .map((o) => enrichOffer(o, db, { userId: auth.user.id }))
    .filter(Boolean);

  const notifications = db.notifications
    .filter((n) => n.user_id === auth.user.id)
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

  const approvalHistory = db.approval_history.filter((h) =>
    offers.some((o) => (o as { id: string }).id === h.entity_id)
  );

  return NextResponse.json({
    user: auth.user,
    businesses: ownedBusinesses,
    offers,
    notifications,
    approvalHistory,
    cities: db.cities.filter((c) => c.is_active),
    localities: db.localities.filter((l) => l.is_active),
    categories: db.categories.filter((c) => c.is_active),
  });
}
