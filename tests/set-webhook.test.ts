import assert from "node:assert/strict";
import { after, test } from "node:test";
import { config } from "../supabase/src/config.ts";

const originalBotToken = config.TELEGRAM_BOT_TOKEN;
const originalWebhookSecret = config.TELEGRAM_WEBHOOK_SECRET;
const originalPublicUrl = config.PUBLIC_URL;
const originalSupabaseUrl = Deno.env.get("SUPABASE_URL");
const originalPublishableKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
const originalSecretKey = Deno.env.get("SUPABASE_SECRET_KEY");
config.TELEGRAM_BOT_TOKEN = "test-token";
config.TELEGRAM_WEBHOOK_SECRET = "telegram-secret";
config.PUBLIC_URL = "https://bot.trycloudflare.com";
Deno.env.set("SUPABASE_URL", "https://example.supabase.co");
Deno.env.set("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test_key");
Deno.env.set("SUPABASE_SECRET_KEY", "sb_secret_test_key");
const setWebhook = (await import("../supabase/functions/set-webhook/index.ts")).default;
after(() => {
  config.TELEGRAM_BOT_TOKEN = originalBotToken;
  config.TELEGRAM_WEBHOOK_SECRET = originalWebhookSecret;
  config.PUBLIC_URL = originalPublicUrl;
  if (originalSupabaseUrl === undefined) Deno.env.delete("SUPABASE_URL");
  else Deno.env.set("SUPABASE_URL", originalSupabaseUrl);
  if (originalPublishableKey === undefined)
    Deno.env.delete("SUPABASE_PUBLISHABLE_KEY");
  else Deno.env.set("SUPABASE_PUBLISHABLE_KEY", originalPublishableKey);
  if (originalSecretKey === undefined) Deno.env.delete("SUPABASE_SECRET_KEY");
  else Deno.env.set("SUPABASE_SECRET_KEY", originalSecretKey);
});

const setWebhookHandler = setWebhook.fetch;

const requestRegistration = () =>
  setWebhookHandler(
    new Request("http://localhost/functions/v1/set-webhook", {
      method: "POST",
    }),
  );

const telegramSuccess = () => Response.json({ ok: true, result: true });

test("set-webhook rejects a non-HTTPS public URL before contacting Telegram", async (t) => {
  const originalUrl = config.PUBLIC_URL;
  let fetchCalled = false;
  t.mock.method(globalThis, "fetch", async () => {
    fetchCalled = true;
    return telegramSuccess();
  });
  config.PUBLIC_URL = "http://localhost:54321";

  try {
    await assert.rejects(requestRegistration(), /Webhook URL must use HTTPS/);
    assert.equal(fetchCalled, false);
  } finally {
    config.PUBLIC_URL = originalUrl;
  }
});

test("set-webhook builds the callback from PUBLIC_URL without a custom auth header", async (t) => {
  let request: { url: string; payload: Record<string, unknown> } | undefined;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    request = { url: String(url), payload: JSON.parse(String(options?.body)) };
    return telegramSuccess();
  });

  const response = await requestRegistration();
  const responseBody = await response.json();
  const telegramPayload = request!.payload;

  assert.equal(response.status, 200);
  assert.match(request!.url, /\/setWebhook$/);
  assert.equal(
    responseBody.webhookUrl,
    "https://bot.trycloudflare.com/functions/v1/telegram-webhook",
  );
  assert.deepEqual(responseBody.result, { ok: true, result: true });
  assert.equal(
    telegramPayload.url,
    "https://bot.trycloudflare.com/functions/v1/telegram-webhook",
  );
  assert.equal(telegramPayload.secret_token, "telegram-secret");
  assert.deepEqual(telegramPayload.allowed_updates, ["message"]);
  assert.doesNotMatch(String(telegramPayload.url), /telegram-secret/);
});

test("set-webhook is safe to invoke repeatedly with the same configuration", async (t) => {
  const requests: Array<Record<string, unknown>> = [];
  t.mock.method(globalThis, "fetch", async (_url, options) => {
    requests.push(JSON.parse(String(options?.body)));
    return telegramSuccess();
  });

  const first = await requestRegistration();
  const second = await requestRegistration();

  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[0], requests[1]);
});

test("set-webhook propagates Telegram API rejection without exposing credentials", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ ok: false, description: "rejected" }),
  );

  await assert.rejects(requestRegistration(), (error) => {
    assert.match(error.message, /Telegram API rejected/);
    assert.doesNotMatch(error.message, /telegram-secret|test-token/);
    return true;
  });
});
