import { createBrowserClient } from '@supabase/ssr';
import { createSupabaseSafeFetch } from './fetch';

export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) {
    throw new Error('Supabase browser environment variables are not configured.');
  }
  return createBrowserClient(url, anonKey, {
    global: {
      fetch: createSupabaseSafeFetch(),
    },
  });
}
