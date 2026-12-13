/**
 * Wraps fetch to strip non-JWT Supabase API keys (`sb_publishable_...` and `sb_secret_...`)
 * from the `Authorization: Bearer` header while keeping `apikey` and genuine user JWTs intact.
 */
export function createSupabaseSafeFetch(
  baseFetch: typeof fetch = fetch
): typeof fetch {
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(
      init?.headers ?? (input instanceof Request ? input.headers : undefined)
    );
    const auth = headers.get('Authorization');

    if (auth) {
      const token = auth.replace(/^Bearer\s+/i, '').trim();
      if (
        token.startsWith('sb_publishable_') ||
        token.startsWith('sb_secret_')
      ) {
        headers.delete('Authorization');
      }
    }

    return baseFetch(input, { ...init, headers });
  };
}
