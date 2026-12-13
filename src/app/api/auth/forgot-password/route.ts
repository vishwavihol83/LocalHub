import { NextResponse } from 'next/server';
import { isSupabaseConfigured, getSiteUrl } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${getSiteUrl()}/profile?tab=security`,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({
        ok: true,
        message: 'If an account exists for this email, a password reset link has been sent.',
      });
    }

    return NextResponse.json({
      ok: true,
      sandbox: true,
      message:
        'Demo Sandbox Mode: Password reset emails require SMTP/Supabase configuration. For demo accounts use password "Demo@1234", or sign in and change your password inside My Profile.',
    });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
