export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(
    url &&
      anonKey &&
      (url.startsWith('https://') || url.startsWith('http://')) &&
      !url.includes('your-project') &&
      !url.includes('YOUR_PROJECT')
  );
}

export function isSupabaseServiceConfigured(): boolean {
  return (
    isSupabaseConfigured() &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim())
  );
}

export function isServerlessReadOnlyEnv(): boolean {
  if (process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV)) {
    return true;
  }
  const cwd = process.cwd();
  if (cwd === '/var/task' || cwd.startsWith('/var/task/')) {
    return true;
  }
  return false;
}

export function getSessionSecret(): string {
  return (
    process.env.LOCALHUB_SESSION_SECRET?.trim() ||
    'localhub-dev-sandbox-secret-2026-do-not-use-in-prod'
  );
}

export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit;
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) return `https://${vercelUrl}`;
  return 'http://localhost:3000';
}
