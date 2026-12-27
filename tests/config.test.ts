import assert from "node:assert/strict";
import { test } from "node:test";
import { validateConfig } from "../supabase/src/config.ts";

const validConfig = {
  publicUrl: "https://sample.trycloudflare.com",
  TELEGRAM_BOT_TOKEN: "private-token-value",
  TELEGRAM_WEBHOOK_SECRET: "private-webhook-secret",
};

test("validateConfig accepts an HTTPS public base URL", () => {
  assert.equal(validateConfig(validConfig), validConfig);
});

test("validateConfig reports missing variables without exposing secret values", () => {
  assert.throws(
    () => validateConfig({
      ...validConfig,
      publicUrl: "",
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
    () => validateConfig({ ...validConfig, publicUrl: "http://localhost:54321" }),
    /HTTPS/,
  );
});

test("validateConfig rejects malformed public URLs", () => {
  assert.throws(
    () => validateConfig({ ...validConfig, publicUrl: "not-a-url" }),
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
      () => validateConfig({ ...validConfig, publicUrl }),
      /PUBLIC_URL/,
    );
  }
});
