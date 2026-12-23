import { createSupabaseFetch } from "./supabase-key-fetch.ts";

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

Deno.test("opaque API key is sent as apikey, not as a JWT bearer token", async () => {
  const apiKey = "sb_secret_";
  let requestHeaders = new Headers();
  const fetcher = createSupabaseFetch(apiKey, async (_input, init) => {
    requestHeaders = new Headers(init?.headers);
    return new Response("ok");
  });

  await fetcher("https://example.invalid/rest/v1/", {
    headers: { Authorization: `Bearer ${apiKey}` },
  });

  assert(requestHeaders?.get("apikey") === apiKey, "API key header was not preserved");
  assert(!requestHeaders?.has("Authorization"), "opaque key was sent as a bearer token");
});

Deno.test("opaque service key does not replace a different caller token", async () => {
  const apiKey = "sb_secret_";
  let requestHeaders = new Headers();
  const fetcher = createSupabaseFetch(apiKey, async (_input, init) => {
    requestHeaders = new Headers(init?.headers);
    return new Response("ok");
  });

  await fetcher("https://example.invalid/rest/v1/", {
    headers: { Authorization: "Bearer user-session-token" },
  });

  assert(requestHeaders?.get("apikey") === apiKey, "API key header was not preserved");
  assert(
    requestHeaders?.get("Authorization") === "Bearer user-session-token",
    "different caller token was changed",
  );
});