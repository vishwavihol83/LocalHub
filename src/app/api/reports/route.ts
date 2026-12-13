import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getDb, submitOfferReport } from '@/lib/store';
import type { OfferReport } from '@/lib/types';

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from('reports')
      .select('*')
      .eq('reporter_id', user.id)
      .order('created_at', { ascending: false });

    const rows = (data || []) as OfferReport[];
    const offerIds = Array.from(new Set(rows.map((r) => r.offer_id)));
    const lookup = new Map<string, { title: string; slug: string }>();
    if (offerIds.length > 0) {
      const { data: offers } = await supabase
        .from('offers')
        .select('id, title, slug')
        .in('id', offerIds);
      for (const o of (offers || []) as Array<{
        id: string;
        title: string;
        slug: string;
      }>) {
        lookup.set(o.id, o);
      }
    }

    const reports = rows.map((r) => ({
      ...r,
      offer_title: lookup.get(r.offer_id)?.title || 'Offer',
      offer_slug: lookup.get(r.offer_id)?.slug || r.offer_id,
    }));
    return NextResponse.json({ reports });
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
    const details = body.details ? String(body.details).trim() : undefined;
    if (!offer_id || reason.length < 4) {
      return NextResponse.json(
        { error: 'Offer ID and a clear reason are required.' },
        { status: 400 }
      );
    }

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data: report, error } = await supabase
        .from('reports')
        .insert({
          offer_id,
          reporter_id: user.id,
          reason,
          details: details || null,
          status: 'open',
        })
        .select('*')
        .single();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ report }, { status: 201 });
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
