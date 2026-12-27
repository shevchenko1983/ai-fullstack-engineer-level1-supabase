import assert from "node:assert/strict";
import { after, test } from "node:test";

const originalSupabaseUrl = Deno.env.get("SUPABASE_URL");
const originalPublishableKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
const originalSecretKey = Deno.env.get("SUPABASE_SECRET_KEY");
Deno.env.set("SUPABASE_URL", "https://example.supabase.co");
Deno.env.set("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test_key");
Deno.env.set("SUPABASE_SECRET_KEY", "sb_secret_test_key");
const health = (await import("../supabase/functions/health/index.ts")).default;
after(() => {
  if (originalSupabaseUrl === undefined) Deno.env.delete("SUPABASE_URL");
  else Deno.env.set("SUPABASE_URL", originalSupabaseUrl);
  if (originalPublishableKey === undefined) Deno.env.delete("SUPABASE_PUBLISHABLE_KEY");
  else Deno.env.set("SUPABASE_PUBLISHABLE_KEY", originalPublishableKey);
  if (originalSecretKey === undefined) Deno.env.delete("SUPABASE_SECRET_KEY");
  else Deno.env.set("SUPABASE_SECRET_KEY", originalSecretKey);
});

test("health returns 200 with only status ok and makes no external requests", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", () => {
    throw new Error("health must not call external services");
  });

  for (const method of ["GET", "POST"]) {
    const response = await health.fetch(
      new Request("http://localhost/functions/v1/health", { method }),
    );
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ok" });
  }

  assert.equal(fetch.mock.callCount(), 0);
});
