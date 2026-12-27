# Telegram Edge Function Entrypoints Implementation Plan

> **Superseded historical plan:** This is a snapshot of an earlier implementation plan, not a current runtime contract. Use `docs/telegram-bot.md` and the source under `supabase/` for current behavior.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement both Supabase Edge Function handlers with `withSupabase` in their `index.ts` files, preserve Telegram bot behavior, and deploy them to the designated remote project.

**Architecture:** `supabase/functions/telegram-webhook/index.ts` and `supabase/functions/set-webhook/index.ts` each default-export `{ fetch: withSupabase({ auth: "none" }, handler) }`. The `index.ts` files own HTTP method/auth/body/response handling; shared use cases, provider adapters, configuration, and response presentation remain in `supabase/src`. Each handler enforces its Telegram-specific secret header because Telegram and the local registration script do not send Supabase API keys. `supabase/functions` contains only the two Edge Function directories.

**Tech Stack:** Deno 2, TypeScript, Supabase Edge Runtime, Supabase CLI, `jsr:@supabase/server@1.10.0`.

**Spec:** `docs/specs/telegram-supabase-edge-migration-design.md`

## Global Constraints

- Preserve `/start`, `/convert`, `/weather`, `/joke`, and `/dog` behavior, response wording, and delivery fallbacks.
- `telegram-webhook` checks `x-telegram-bot-api-secret-token` before external calls; invalid or missing secret returns `401`.
- `set-webhook` accepts no caller-supplied callback URL and only registers the configured HTTPS URL.
- Malformed Telegram JSON returns `400`; irrelevant updates are acknowledged without external calls.
- `set-webhook` accepts only the configured HTTPS callback ending in `/functions/v1/telegram-webhook`, and is safe to invoke repeatedly.
- Keep secrets out of source, logs, responses, and Git; tests use mocked network calls.
- Pin runtime types to `jsr:@supabase/functions-js@2.121.0/edge-runtime.d.ts` and `withSupabase` to `jsr:@supabase/server@1.10.0`; use `auth: "none"`; enforce Telegram's secret header only on the Telegram ingress.
- Do not query or persist bot data through Supabase; the wrapper is used for Edge Function auth/CORS context only.
- Deploy both functions with Supabase CLI to project ref `whemrtubapyowajograx` after verification. Do not register a live Telegram webhook.

## Review Focus

- Invalid Telegram secret must return `401` before any provider or Telegram API call.
- Registration must never use a callback URL supplied by the request; invalid configured URLs must fail before contacting Telegram.
- Malformed JSON and missing update fields must retain the documented `400` / acknowledged-ignore behavior.
- Invalid or HTTP webhook URLs must fail before contacting Telegram.
- Telegram delivery rejection/network failure must retain the existing fallback and final `502` behavior without leaking request content or credentials.

---

### Task 1: Put the Telegram webhook Edge handler in its entrypoint

**Files:**
- Modify: `supabase/functions/telegram-webhook/index.ts`
- Modify: `supabase/src/presentation/telegram-webhook-handler.ts` to retain reusable command orchestration and response delivery while removing its HTTP request boundary
- Modify: `tests/telegram-message-router.test.ts`

**Interfaces:**
- `index.ts` default-exports `{ fetch: withSupabase({ auth: "none" }, async (request: Request): Promise<Response> => ...) }`.
- The handler in `index.ts` owns method validation, Telegram secret validation, JSON parsing, update validation, and safe HTTP results; valid updates delegate to the existing shared `handleTelegramUpdate(update)` in `supabase/src/presentation/telegram-webhook-handler.ts`.
- `auth: "none"` is required because Telegram does not send Supabase publishable/secret API keys; the Telegram secret header remains mandatory.

- [ ] **Step 1: Change router tests to call the default export's `fetch` from the Edge entrypoint**

  Keep the existing request cases and assertions. Add a test that `OPTIONS` is handled by the wrapper's CORS preflight without dispatching a Telegram update.
- [ ] **Step 2: Run the targeted test and verify the new Edge entrypoint contract fails**

  Run: `deno test --no-check --allow-env --allow-net tests/telegram-message-router.test.ts`
  Expected: FAIL because the current `index.ts` has no default `fetch` export; it must not fail due to module resolution.
- [ ] **Step 3: Implement the Edge handler in `telegram-webhook/index.ts`**

  Import `jsr:@supabase/functions-js@2.121.0/edge-runtime.d.ts` and `withSupabase` from `jsr:@supabase/server@1.10.0`. Default-export `{ fetch: withSupabase({ auth: "none" }, handler) }`. Validate method and Telegram secret, parse JSON, delegate updates to `handleTelegramUpdate`, preserve fallback behavior, and return safe status codes.
- [ ] **Step 4: Run targeted and full behavior tests plus type-check**

  Run: `deno test --no-check --allow-env --allow-net tests/telegram-message-router.test.ts`
  Expected: all Telegram webhook contract tests pass.

  Run: `deno task test` and `deno task check`
  Expected: all tests pass and both Edge Function modules type-check.

---

### Task 2: Put webhook registration in its entrypoint

**Files:**
- Modify: `supabase/functions/set-webhook/index.ts`
- Delete after migration: `supabase/src/presentation/set-webhook-handler.ts`
- Modify: `tests/set-webhook.test.ts`

**Interfaces:**
- `index.ts` default-exports `{ fetch: withSupabase({ auth: "none" }, async (request: Request): Promise<Response> => ...) }`.
- The handler in `index.ts` owns method validation, configured callback URL validation, Telegram registration, and safe HTTP results; no custom setup header is required.
- Registration uses only the configured HTTPS callback and `TELEGRAM_WEBHOOK_SECRET` through the existing Telegram adapter; callers cannot override the callback URL.

- [ ] **Step 1: Change registration tests to call the default export's `fetch` from the Edge entrypoint**

  Keep assertions for invalid/missing configured callback URL, a valid registration payload without any custom auth header, repeat invocation, and Telegram/network failure. Add an `OPTIONS` preflight case and confirm it makes no Telegram request.
- [ ] **Step 2: Run the targeted test and verify the new Edge entrypoint contract fails**

  Run: `deno test --no-check --allow-env --allow-net tests/set-webhook.test.ts`
  Expected: FAIL because the current `index.ts` has no default `fetch` export; it must not fail due to module resolution.
- [ ] **Step 3: Implement the Edge handler in `set-webhook/index.ts`**

  Import `jsr:@supabase/functions-js@2.121.0/edge-runtime.d.ts` and `withSupabase` from `jsr:@supabase/server@1.10.0`. Default-export `{ fetch: withSupabase({ auth: "none" }, handler) }`. Validate the configured callback URL before contacting Telegram, call the existing Telegram adapter, and return safe status codes; the request body cannot choose the callback URL.
- [ ] **Step 4: Run targeted and full behavior tests plus type-check**

  Run: `deno test --no-check --allow-env --allow-net tests/set-webhook.test.ts`
  Expected: all registration contract tests pass.

  Run: `deno task test` and `deno task check`
  Expected: all tests pass and both Edge Function modules type-check.

---

### Task 3: Verify and deploy both Edge Functions

**Files:**
- Modify: `deno.json` if the pinned JSR module needs explicit task/check handling
- Modify: `AGENTS.md`, `docs/telegram-bot.md`, and the design spec to document `withSupabase` and remote deployment
- Test: all `tests/*.test.ts`
- Remote target: Supabase project ref `whemrtubapyowajograx`

- [ ] **Step 1: Verify `supabase/functions` contains only `telegram-webhook/index.ts` and `set-webhook/index.ts`**
- [ ] **Step 2: Run `deno task test` and `deno task check`**

  Expected: all behavior tests pass and both source/entrypoint modules type-check.
- [ ] **Step 3: Check remote configuration without displaying secret values**

  Run: `supabase secrets list --remote=whemrtubapyowajograx`
  Expected: CLI reports only names; do not read or print values. If required Telegram secret names are absent, do not register the live webhook and report that the functions need secrets configured.
- [ ] **Step 4: Deploy the two functions with JWT verification disabled**

  Run: `supabase functions deploy telegram-webhook set-webhook --remote=whemrtubapyowajograx --no-verify-jwt --use-api`
  Expected: CLI reports both function deployments successful. `--use-api` avoids requiring local Docker; `--no-verify-jwt` keeps the public Edge handler reachable; the Telegram ingress still checks Telegram's own secret header, and the registration function only uses the configured callback.
- [ ] **Step 5: Verify the remote function list**

  Run: `supabase functions list --remote=whemrtubapyowajograx`
  Expected: both `telegram-webhook` and `set-webhook` appear. Do not invoke webhook registration or send Telegram messages.
- [ ] **Step 6: Update active docs to match the deployed entrypoints and auth behavior**
