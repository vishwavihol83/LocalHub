import { NextResponse } from 'next/server';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  authenticateLocalUser,
  appendAuditLog,
  getDb,
  saveDb,
} from '@/lib/store';
import { createSessionToken, SESSION_COOKIE_NAME } from '@/lib/session';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim();
    const password = String(body.password || '');

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error || !data.user) {
        return NextResponse.json(
          { error: error?.message || 'Invalid login credentials.' },
          { status: 401 }
        );
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();

      return NextResponse.json({ user: profile || data.user });
    }

    const user = authenticateLocalUser(email, password);
    if (!user) {
      return NextResponse.json(
        { error: 'Invalid email or password, or account suspended.' },
        { status: 401 }
      );
    }

    const db = getDb();
    appendAuditLog(db, user, 'USER_LOGIN', 'profile', user.id, {
      method: 'password',
    });
    saveDb(db);

    const token = createSessionToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const response = NextResponse.json({ user });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
      secure: process.env.NODE_ENV === 'production',
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: 'Unable to process login request.' },
      { status: 400 }
    );
  }
}
