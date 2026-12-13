import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-server';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { sbModerateBusiness } from '@/lib/supabase-db';
import { getDb, moderateBusinessByAdmin, saveDb } from '@/lib/store';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(['admin', 'super_admin']);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();

    if (body.action === 'toggle_feature') {
      if (isSupabaseConfigured()) {
        const client =
          createSupabaseAdminClient() || (await createSupabaseServerClient());
        const { data: biz } = await client
          .from('businesses')
          .select('id, is_featured')
          .eq('id', id)
          .maybeSingle();
        if (!biz) {
          return NextResponse.json(
            { error: 'Business not found.' },
            { status: 404 }
          );
        }
        const { data: updated } = await client
          .from('businesses')
          .update({ is_featured: !biz.is_featured })
          .eq('id', id)
          .select('*')
          .single();
        return NextResponse.json({ business: updated });
      }

      const db = getDb();
      const biz = db.businesses.find((b) => b.id === id);
      if (!biz) {
        return NextResponse.json({ error: 'Business not found.' }, { status: 404 });
      }
      biz.is_featured = !biz.is_featured;
      biz.updated_at = new Date().toISOString();
      saveDb(db);
      return NextResponse.json({ business: biz });
    }

    const status = body.status as 'approved' | 'rejected' | 'suspended' | 'pending';
    if (!['approved', 'rejected', 'suspended', 'pending'].includes(status)) {
      return NextResponse.json({ error: 'Invalid status.' }, { status: 400 });
    }

    const res = isSupabaseConfigured()
      ? await sbModerateBusiness(
          auth.user,
          id,
          status,
          body.reason ? String(body.reason) : undefined
        )
      : moderateBusinessByAdmin(
          auth.user,
          id,
          status,
          body.reason ? String(body.reason) : undefined
        );

    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ business: res.business });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
