import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { getDb } from '@/lib/store';

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ user: null, unreadNotifications: 0 });
  }
  const db = getDb();
  const unreadNotifications = db.notifications.filter(
    (n) => n.user_id === user.id && !n.is_read
  ).length;
  return NextResponse.json({ user, unreadNotifications });
}
