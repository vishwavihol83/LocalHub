import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getDb, saveDb } from '@/lib/store';

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    return NextResponse.json({ notifications: data || [] });
  }

  const db = getDb();
  const notifications = db.notifications
    .filter((n) => n.user_id === user.id)
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  return NextResponse.json({ notifications });
}

export async function PATCH(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const body = await request.json();

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      if (body.mark_all) {
        await supabase
          .from('notifications')
          .update({ is_read: true })
          .eq('user_id', user.id);
      } else if (body.id) {
        await supabase
          .from('notifications')
          .update({ is_read: true })
          .eq('id', body.id)
          .eq('user_id', user.id);
      }
      return NextResponse.json({ ok: true });
    }

    const db = getDb();
    if (body.mark_all) {
      db.notifications.forEach((n) => {
        if (n.user_id === user.id) n.is_read = true;
      });
    } else if (body.id) {
      const target = db.notifications.find(
        (n) => n.id === body.id && n.user_id === user.id
      );
      if (target) target.is_read = true;
    }

    saveDb(db);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
