import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-server';
import { isSupabaseConfigured } from '@/lib/env';
import { sbGetAdminOverview } from '@/lib/supabase-db';
import {
  enrichBusiness,
  enrichOffer,
  getDb,
  stripPassword,
} from '@/lib/store';

export async function GET() {
  const auth = await requireRole(['admin', 'super_admin']);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (isSupabaseConfigured()) {
    const data = await sbGetAdminOverview(auth.user);
    return NextResponse.json(data);
  }

  const db = getDb();
  const offers = db.offers
    .map((o) => enrichOffer(o, db, { userId: auth.user.id }))
    .filter(Boolean);
  const businesses = db.businesses
    .map((b) => enrichBusiness(b, db))
    .filter(Boolean);
  const users = db.users.map(stripPassword);
  const reports = db.reports.map((r) => ({
    ...r,
    offer_title: db.offers.find((o) => o.id === r.offer_id)?.title || 'Offer',
    reporter_name:
      db.users.find((u) => u.id === r.reporter_id)?.full_name || 'User',
  }));

  return NextResponse.json({
    user: auth.user,
    offers,
    businesses,
    users,
    categories: db.categories,
    reports,
    approvalHistory: db.approval_history.slice(0, 100),
    cities: db.cities,
    localities: db.localities,
    adminRoles: db.admin_roles,
    auditLogs: db.audit_logs.slice(0, 100),
    platformSettings: db.platform_settings,
  });
}
