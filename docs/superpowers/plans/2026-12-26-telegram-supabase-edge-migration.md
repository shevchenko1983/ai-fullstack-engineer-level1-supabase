# Telegram Supabase Edge Migration Implementation Plan

> **Superseded historical plan:** This records the migration plan, not the current runtime contract. Use `docs/telegram-bot.md` and the source under `supabase/` for current behavior.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate the stateless Telegram bot from Node/Hono `.mjs` code to TypeScript Supabase Edge Functions, with a Deno-task local workflow and Cloudflare Tunnel support.

**Architecture:** Shared application/use-case/presenter/adapters live under `supabase/src`. `telegram-webhook/index.ts` validates Telegram's secret header and delegates to shared update handling; `set-webhook/index.ts` validates the configured HTTPS callback and registers it with Telegram. The registration request does not accept a URL from callers. Supabase Edge Runtime provides the gateway; the bot does not persist data.

**Tech Stack:** Deno 2, TypeScript, Supabase CLI Edge Runtime, Cloudflare `cloudflared`, Deno built-in test runner, native `fetch` (injected where tests need a stub).

**Spec:** `docs/specs/telegram-supabase-edge-migration-design.md`

## Global Constraints

- Preserve `/start`, `/convert`, `/weather`, `/joke`, and `/dog` behavior, response wording, and delivery fallbacks.
- Keep `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` outside source control and logs; `.env.example` contains empty secret values only.
- Validate `x-telegram-bot-api-secret-token` on every Telegram webhook request. `set-webhook` uses only the configured callback URL and accepts no caller-supplied URL.
- `set-webhook` is idempotent and rejects a missing, invalid, or non-HTTPS webhook URL before making a Telegram request.
- `deno.json` tasks each have a `description`; requested tasks: start/stop Supabase, open Cloudflare tunnel, register webhook, and serve functions with hot reload.
- Remote Supabase URL: `https://whemrtubapyowajograx.supabase.co`. Do not deploy or register a live Telegram webhook as part of this migration.
- Do not add an application database client, Supabase Auth client, Storage, Realtime, or third-party runtime dependency; CLI-required local PostgreSQL is infrastructure only and receives no bot data.
- Remove Hono and Node server startup from the bot; use Deno-compatible TypeScript imports and runtime APIs.
- Local Supabase startup must exclude/disable unused services based on the installed Supabase CLI's supported options; do not assume `supabase start` is database-free.
- The current project files are untracked, so there is no Git rollback point. Before implementation, preserve a baseline without overwriting user files; keep all old `.mjs` modules until the Deno tests and local Edge Functions pass. Do not use `git reset` as rollback.

## Review Focus

- Missing/wrong Telegram secret → `telegram-webhook` returns `401` and performs no provider or Telegram API calls.
- Invalid/missing configured URL → `set-webhook` returns `400` and makes no Telegram API call; requests cannot override the configured URL.
- Bad JSON, absent message/chat/text, unknown command → preserve current `400`/acknowledged-ignore/command-list behavior as appropriate.
- Cloudflare URL absent, malformed, or HTTP → registration fails before contacting Telegram; no secret is embedded in the resulting URL or logs.
- Telegram response rejection/network failure → preserve fallback delivery; if both result and fallback delivery fail, return `502` without logging credentials or update contents.

---

### Task 1: Establish Deno test harness and preserve behavior contracts

**Files:**
- Create: `deno.json`
- Modify: `tests/application-response-contract.test.mjs` → `.test.ts`
- Modify: `tests/telegram-response-presenter.test.mjs` → `.test.ts`
- Modify: `tests/telegram-message-router.test.mjs` → `.test.ts`
- Modify: `tests/telegram-api-client.test.mjs` → `.test.ts`
- Modify: `tests/config.test.mjs` → `.test.ts`
- Delete: `tests/startup.test.mjs` (Node process startup behavior no longer exists; Edge HTTP behavior is covered in webhook tests)
- Delete: `tests/render-config.test.mjs` (it asserts a missing `render.yaml` and the Render deployment path is not part of the target runtime)

**Interfaces:**
- Consumes: behavior currently asserted by the existing Node test files.
- Produces: `deno task test` runs `deno test --allow-env --allow-net tests`; `deno task check` runs `deno check` over function entrypoints and test modules. Every task object includes a human-readable `description`.

- [ ] **Step 1: Convert existing behavior assertions into Deno tests**

  Preserve exact command outputs, response fallbacks, and adapter request payload assertions. Replace `node:test`/`node:assert` and process-wide environment mutation with Deno test APIs and explicit dependency injection. Point test imports at the planned `supabase/functions/_shared` TypeScript modules; those imports are expected to fail until the modules are migrated.
- [ ] **Step 2: Add `deno.json` test/check tasks and run the test task**

  Run: `deno task test`
  Expected: FAIL because the target TypeScript modules do not exist yet, not because of Node built-in imports or invalid Deno task syntax.
- [ ] **Step 3: Keep the suite focused on contracts**

  Keep assertions for command behavior, response payloads, validation boundaries, error fallbacks, and secret non-disclosure. Do not retain a test for a Node server process that will be removed.

---

### Task 2: Port configuration, use cases, adapters, and presenter to typed shared modules

**Files:**
- Create: `supabase/functions/_shared/types.ts`
- Create: `supabase/functions/_shared/config.ts`
- Create: `supabase/functions/_shared/adapters/frankfurter-api-client.ts`
- Create: `supabase/functions/_shared/adapters/weather-api-client.ts`
- Create: `supabase/functions/_shared/adapters/joke-api-client.ts`
- Create: `supabase/functions/_shared/adapters/dog-api-client.ts`
- Create: `supabase/functions/_shared/adapters/telegram-api-client.ts`
- Create: `supabase/functions/_shared/application/convert-currency-use-case.ts`
- Create: `supabase/functions/_shared/application/get-weather-use-case.ts`
- Create: `supabase/functions/_shared/application/get-joke-use-case.ts`
- Create: `supabase/functions/_shared/application/get-dog-use-case.ts`
- Create: `supabase/functions/_shared/application/show-commands-use-case.ts`
- Create: `supabase/functions/_shared/application/start-use-case.ts`
- Create: `supabase/functions/_shared/presentation/telegram-response-presenter.ts`
- Test: corresponding `tests/*.test.ts`

**Interfaces:**
- `config` exposes `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, and `PUBLIC_URL` from Deno environment variables; required values are validated at the function boundary.
- Use cases keep their current `.execute(...)` inputs and return discriminated structured outcomes.
- `telegramApiClient` exposes `sendMessage(chatId, text)`, `sendPhoto(chatId, photoUrl)`, and `setWebhook(webhookUrl)` using an injectable fetch implementation for tests.
- `telegramResponsePresenter.present(outcome)` returns a typed Telegram text/photo payload with optional fallback text.

- [ ] **Step 1: Add TypeScript outcome and payload types**

  Define the discriminated union for all current outcomes and a typed presenter response; use the existing behavior tests as the expected contract.
- [ ] **Step 2: Port the provider adapters and use cases without changing behavior**

  Keep their current external endpoints, input validation, response mapping, and error outcomes. Use explicit `fetch` injection at adapter boundaries so tests never call live external services.
- [ ] **Step 3: Port Telegram API adapter and presenter**

  Preserve HTTP/Telegram error handling and payload shape; reject non-HTTPS webhook URLs before `fetch`.
- [ ] **Step 4: Run behavior tests and type checking**

  Run: `deno task test`
  Expected: all use-case, presenter, and Telegram client tests pass with stubbed fetch.

  Run: `deno task check`
  Expected: no type errors for shared modules and test imports.

---

### Task 3: Add shared Telegram update handler and public webhook function

**Files:**
- Create: `supabase/functions/_shared/presentation/telegram-update-handler.ts`
- Create: `supabase/functions/telegram-webhook/index.ts`
- Modify: `supabase/config.toml` (function JWT setting for Telegram ingress)
- Modify: `tests/telegram-message-router.test.ts` → target shared handler and request handler

**Interfaces:**
- `handleTelegramUpdate(update: unknown): Promise<void>` validates update shape, dispatches use cases, presents results, and delivers Telegram responses.
- Edge entrypoint accepts `Request` and returns `Response`; Telegram update requests require `x-telegram-bot-api-secret-token` equal to `TELEGRAM_WEBHOOK_SECRET`.

- [ ] **Step 1: Add tests for the handler and HTTP boundary**

  Assert valid `/start`, all existing command paths, unknown/ordinary text, invalid JSON, missing fields, wrong/missing Telegram secret, and delivery fallback/final-failure behavior.
- [ ] **Step 2: Run the targeted tests to verify the new boundary is missing**

  Run: `deno test --allow-env --allow-net tests/telegram-message-router.test.ts`
  Expected: FAIL because `handleTelegramUpdate` and the function handler have not been implemented.
- [ ] **Step 3: Implement shared update handling and Edge Function entrypoint**

  Keep HTTP parsing/authentication in the entrypoint and command/application orchestration in the shared handler. Configure the ingress so Supabase JWT validation does not block Telegram; the Telegram secret header is the required request authentication.
- [ ] **Step 4: Run the targeted test and type-check commands**

  Run: `deno test --allow-env --allow-net tests/telegram-message-router.test.ts`
  Expected: PASS for all webhook contract cases.

  Run: `deno task check`
  Expected: PASS.

---

### Task 4: Add protected, repeatable webhook registration

**Files:**
- Create: `supabase/functions/set-webhook/index.ts`
- Create: `tests/set-webhook.test.ts`
- Modify: `supabase/config.toml` (JWT setting for `set-webhook`, if required by the local CLI invocation)

**Interfaces:**
- `POST /functions/v1/set-webhook` requires no custom secret header and only registers the configured HTTPS callback URL.
- Successful request calls Telegram `setWebhook` with the configured HTTPS URL ending in `/functions/v1/telegram-webhook`, `TELEGRAM_WEBHOOK_SECRET`, and allowed updates `message`.
- Repeated calls with the same configuration are successful and make the same registration request; no additional persistent state is created.

- [ ] **Step 1: Write tests for auth, URL validation, Telegram errors, and repeat calls**

  Assert non-HTTPS/missing URL does not call Telegram; requests without custom auth headers can register the configured callback; valid calls pass the expected Telegram payload; two valid calls both succeed; Telegram/network rejection returns a safe failure response.
- [ ] **Step 2: Run the targeted test and confirm it fails before implementation**

  Run: `deno test --allow-env --allow-net tests/set-webhook.test.ts`
  Expected: FAIL because the function handler is not implemented.
- [ ] **Step 3: Implement `set-webhook`**

  Validate the configured HTTPS URL before using Telegram credentials, never return or log secrets, and do not accept callback URLs from the request. Do not persist registration state; Telegram's `setWebhook` operation is the idempotent external action.
- [ ] **Step 4: Run targeted test and type-check**

  Run: `deno test --allow-env --allow-net tests/set-webhook.test.ts`
  Expected: PASS.

  Run: `deno task check`
  Expected: PASS.

---

### Task 5: Configure minimal local Supabase and Deno workflows

**Files:**
- Modify: `supabase/config.toml`
- Create: `deno.json` (if not already created in Task 1, extend it)
- Modify: `.env.example`
- Modify: `.gitignore`
- Create: `scripts/register-webhook.ts`

**Interfaces:**
- Deno tasks (each with `description`): `supabase:start`, `supabase:stop`, `cloudflare:tunnel`, `telegram:webhook:register`, and `functions:serve`, plus `test` and `check`.
- `PUBLIC_URL` is the environment-specific HTTPS origin (`<Cloudflare tunnel>` locally); `set-webhook` appends `/functions/v1/telegram-webhook` before registering it. `scripts/register-webhook.ts` posts to the local `set-webhook` function without custom authentication.

- [ ] **Step 1: Inspect installed Supabase CLI help for local service exclusions and serve options**

  Run: `supabase start --help` and `supabase functions serve --help`.
  Expected: record supported exclusion/serve flags; do not start the stack yet.
- [ ] **Step 2: Add minimal local config and environment examples**

  Keep Edge Runtime enabled, disable services not required by the bot, and put blank `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` placeholders in `.env.example`. Keep `PUBLIC_URL` as the environment-specific HTTPS origin; append the callback path in code. Ensure the local env file used by tasks is ignored.
- [ ] **Step 3: Add described Deno tasks and safe registration script**

  Task behavior: `supabase:start` starts the configured minimal local stack; `supabase:stop` stops it; `cloudflare:tunnel` exposes the local Supabase function gateway port; `telegram:webhook:register` runs the registration script; `functions:serve` serves functions with hot reload and local env; `test` and `check` run the Deno verification commands.
- [ ] **Step 4: Validate task definitions without starting services**

  Run: `deno task`
  Expected: all task names and descriptions are listed.

  Run: `deno task check`
  Expected: PASS.

---

### Task 6: Remove Hono/Node runtime and align project documentation

**Files:**
- Delete: `index.mjs`
- Delete: `supabase/src/**/*.mjs` after equivalent TypeScript modules and tests pass
- Modify: `AGENTS.md`
- Modify: `README.md`
- Modify: `docs/telegram-bot.md`
- Modify: `docs/deployment-local.puml`
- Modify: `docs/deployment-production.puml`
- Modify: `docs/telegram-bot-components.puml`
- Modify: `docs/telegram-bot-containers.puml`
- Modify: related use-case diagrams if they mention Hono/Node entrypoint
- Delete or regenerate: `docs/telegram-bot-components.svg` if its source diagram changes and a renderer is available

**Interfaces:**
- Documentation describes `deno task` commands, Edge Function entrypoints, Cloudflare tunnel URL configuration, secret handling, and remote Supabase project target.
- No documented Hono server, Node `index.mjs`, port 3002, or Render health check remains as the bot runtime.

- [ ] **Step 1: Update project instructions and runtime docs**

  Document current actual module paths, local commands, env names, Edge Function request paths, and security boundaries. Do not claim a database is used.
- [ ] **Step 2: Update deployment diagrams and remove stale Node/Render assertions**

  Reflect local tunnel → Supabase function gateway → Edge Function; production diagram identifies the remote Supabase project as target but does not claim it was deployed. Preserve unrelated provider/use-case diagrams.
- [ ] **Step 3: Remove old Hono entrypoint and `.mjs` implementation after tests are green**

  Delete the obsolete Node implementation only after the TypeScript path covers its behavior. Remove any Hono/`@hono/node-server` runtime references from tracked project files.
- [ ] **Step 4: Search for stale references**

  Run content search for `Hono`, `@hono/node-server`, `index.mjs`, `PORT`, and `.mjs` in active source/docs.
  Expected: no active bot runtime or setup instructions refer to the removed Node server; historical plan documents may remain clearly historical.

---

### Task 7: Run local Supabase and end-to-end HTTP verification

**Files:**
- Test: all `tests/*.test.ts`
- Runtime: local Supabase CLI and `cloudflared` only after local env values are configured by the user

**Interfaces:**
- Local function gateway serves `telegram-webhook` and `set-webhook`.
- Cloudflare tunnel points to the local Supabase gateway; webhook URL is configured as `<HTTPS tunnel>/functions/v1/telegram-webhook`.

- [ ] **Step 1: Run the full Deno test suite and type check**

  Run: `deno task test`
  Expected: PASS with no live external service calls.

  Run: `deno task check`
  Expected: PASS.
- [ ] **Step 2: Start the minimal local Supabase stack and serve functions**

  Run: `deno task supabase:start` then `deno task functions:serve`.
  Expected: Edge Runtime starts and both functions are served. Start only services the installed CLI actually requires; if its local gateway requires a Postgres container, document it as CLI infrastructure only (the bot does not use or persist application data there).
- [ ] **Step 3: Verify local webhook boundary with mocked/invalid requests**

  Send local requests with missing/wrong/right Telegram secret and malformed/missing update fields.
  Expected: `401` for invalid secret; `400` for malformed JSON; successful acknowledgement for ignored updates; command dispatch works with provider/Telegram network stubs.
- [ ] **Step 4: Verify the Cloudflare tunnel task and registration readiness without registering live Telegram**

  Confirm the tunnel can expose the local function gateway and the computed function URL is HTTPS. Do not run registration unless the user has supplied/configured the actual Cloudflare URL and secrets.
- [ ] **Step 5: Stop the local stack**

  Run: `deno task supabase:stop`.
  Expected: local Supabase services started by this task are stopped.
