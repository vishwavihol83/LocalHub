import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { getDb, saveDb } from '@/lib/store';

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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
    const db = getDb();
    const now = new Date().toISOString();
    void now;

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
