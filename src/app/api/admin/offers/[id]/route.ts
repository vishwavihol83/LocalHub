import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth-server';
import { isSupabaseConfigured } from '@/lib/env';
import { sbModerateOffer } from '@/lib/supabase-db';
import { moderateOfferByAdmin } from '@/lib/store';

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
    const action = body.action as
      | 'approve'
      | 'reject'
      | 'suspend'
      | 'feature'
      | 'unfeature';
    const reason = body.reason ? String(body.reason) : undefined;

    if (
      !['approve', 'reject', 'suspend', 'feature', 'unfeature'].includes(action)
    ) {
      return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
    }

    const res = isSupabaseConfigured()
      ? await sbModerateOffer(auth.user, id, action, reason)
      : moderateOfferByAdmin(auth.user, id, action, reason);

    if (res.error) {
      return NextResponse.json({ error: res.error }, { status: 400 });
    }
    return NextResponse.json({ offer: res.offer });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
