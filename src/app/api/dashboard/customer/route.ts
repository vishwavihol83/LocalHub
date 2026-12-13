import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { isSupabaseConfigured } from '@/lib/env';
import { sbGetCustomerDashboard } from '@/lib/supabase-db';
import {
  getDb,
  listUserFavourites,
  listUserRecentlyViewed,
} from '@/lib/store';

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (isSupabaseConfigured()) {
    const data = await sbGetCustomerDashboard(user.id);
    return NextResponse.json({ user, ...data });
  }

  const db = getDb();
  const favourites = listUserFavourites(user.id);
  const recentlyViewed = listUserRecentlyViewed(user.id);
  const reports = db.reports
    .filter((r) => r.reporter_id === user.id)
    .map((r) => ({
      ...r,
      offer_title: db.offers.find((o) => o.id === r.offer_id)?.title || 'Offer',
      offer_slug: db.offers.find((o) => o.id === r.offer_id)?.slug || r.offer_id,
    }));
  const notifications = db.notifications
    .filter((n) => n.user_id === user.id)
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

  return NextResponse.json({
    user,
    favourites,
    recentlyViewed,
    reports,
    notifications,
  });
}
