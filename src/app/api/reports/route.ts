import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { getDb, submitOfferReport } from '@/lib/store';

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const db = getDb();
  const reports = db.reports
    .filter((r) => r.reporter_id === user.id)
    .map((r) => ({
      ...r,
      offer_title: db.offers.find((o) => o.id === r.offer_id)?.title || 'Offer',
      offer_slug: db.offers.find((o) => o.id === r.offer_id)?.slug || r.offer_id,
    }));
  return NextResponse.json({ reports });
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json(
      { error: 'Please sign in to submit an offer report.' },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const offer_id = String(body.offer_id || '');
    const reason = String(body.reason || '').trim();
    const details = body.details ? String(body.details) : undefined;
    if (!offer_id || reason.length < 4) {
      return NextResponse.json(
        { error: 'Offer ID and a clear reason are required.' },
        { status: 400 }
      );
    }

    const report = submitOfferReport({
      offer_id,
      reporter_id: user.id,
      reason,
      details,
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Invalid report request.' }, { status: 400 });
  }
}
