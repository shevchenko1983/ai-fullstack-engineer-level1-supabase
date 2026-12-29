import assert from "node:assert/strict";
import { test } from "node:test";
import { config, validateConfig } from "../supabase/src/config.ts";

const validConfig = {
  PUBLIC_URL: "https://sample.trycloudflare.com",
  TELEGRAM_BOT_TOKEN: "private-token-value",
  TELEGRAM_WEBHOOK_SECRET: "private-webhook-secret",
};

const assertEntryPointRejectsInvalidConfig = async (modulePath: string) => {
  const originalConfig = { ...config };
  config.PUBLIC_URL = undefined;
  config.TELEGRAM_BOT_TOKEN = undefined;
  config.TELEGRAM_WEBHOOK_SECRET = undefined;
  try {
    await assert.rejects(import(modulePath), /Missing required environment variables/);
  } finally {
    Object.assign(config, originalConfig);
  }
};

test("telegram-webhook rejects invalid configuration during startup", async () => {
  await assertEntryPointRejectsInvalidConfig(
    "../supabase/functions/telegram-webhook/index.ts?invalid-startup-config",
  );
});

test("set-webhook rejects invalid configuration during startup", async () => {
  await assertEntryPointRejectsInvalidConfig(
    "../supabase/functions/set-webhook/index.ts?invalid-startup-config",
  );
});

test("config prefers LOCAL_ values and falls back to the plain names", async () => {
  const names = ["TELEGRAM_BOT_TOKEN", "LOCAL_TELEGRAM_BOT_TOKEN"];
  const original = names.map((name) => Deno.env.get(name));
  try {
    Deno.env.set("TELEGRAM_BOT_TOKEN", "base-token");
    Deno.env.set("LOCAL_TELEGRAM_BOT_TOKEN", "local-token");
    const local = await import("../supabase/src/config.ts?local-override");
    assert.equal(local.config.TELEGRAM_BOT_TOKEN, "local-token");
    Deno.env.delete("LOCAL_TELEGRAM_BOT_TOKEN");
    const production = await import("../supabase/src/config.ts?production");
    assert.equal(production.config.TELEGRAM_BOT_TOKEN, "base-token");
  } finally {
    names.forEach((name, index) => {
      const value = original[index];
      if (value === undefined) Deno.env.delete(name);
      else Deno.env.set(name, value);
    });
  }
});

test("validateConfig accepts an HTTPS public base URL", () => {
  assert.equal(validateConfig(validConfig), validConfig);
});

test("validateConfig reports missing variables without exposing secret values", () => {
  assert.throws(
    () => validateConfig({
      ...validConfig,
      PUBLIC_URL: "",
      TELEGRAM_WEBHOOK_SECRET: "",
    }),
    (error) => {
      assert.match(error.message, /PUBLIC_URL/);
      assert.match(error.message, /TELEGRAM_WEBHOOK_SECRET/);
      assert.doesNotMatch(error.message, /private-token-value/);
      return true;
    },
  );
});

test("validateConfig rejects non-HTTPS public URLs", () => {
  assert.throws(
    () => validateConfig({ ...validConfig, PUBLIC_URL: "http://localhost:54321" }),
    /HTTPS/,
  );
});

test("validateConfig rejects malformed public URLs", () => {
  assert.throws(
    () => validateConfig({ ...validConfig, PUBLIC_URL: "not-a-url" }),
    /PUBLIC_URL/,
  );
});

test("validateConfig rejects public URLs with a path or query", () => {
  for (const publicUrl of [
    "https://sample.trycloudflare.com/prefix",
    "https://sample.trycloudflare.com?mode=dev",
    "https://sample.trycloudflare.com#fragment",
  ]) {
    assert.throws(
      () => validateConfig({ ...validConfig, PUBLIC_URL: publicUrl }),
      /PUBLIC_URL/,
    );
  }
});
