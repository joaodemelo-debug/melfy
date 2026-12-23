export function createSupabaseFetch(
  supabaseKey: string,
  fetcher: typeof fetch = fetch,
): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );

    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    }

    const isOpaqueApiKey =
      supabaseKey.startsWith("sb_publishable_") || supabaseKey.startsWith("sb_secret_");

    // Opaque API keys belong in apikey, not in the JWT Authorization header.
    if (isOpaqueApiKey && headers.get("Authorization") === `Bearer ${supabaseKey}`) {
      headers.delete("Authorization");
    }

    headers.set("apikey", supabaseKey);
    return fetcher(input, { ...init, headers });
  };
}