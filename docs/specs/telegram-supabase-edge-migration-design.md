# Telegram bot: Supabase Edge Functions migration design

## Intent
Move the existing Telegram bot from Node.js/Hono to TypeScript running in Supabase Edge Functions. Keep the existing Telegram commands and provider integrations, use Cloudflare Tunnel for local Telegram delivery, and provide Deno tasks for the local workflow. The remote Supabase project URL is `https://whemrtubapyowajograx.supabase.co`.

## Goals
- Remove Hono and the Node HTTP server from the bot runtime.
- Move bot modules from `.mjs` to TypeScript modules that run in Supabase Edge Runtime (Deno).
- Keep `/start`, `/convert`, `/weather`, `/joke`, and `/dog` behavior and response fallbacks.
- Create a Telegram webhook Edge Function and a separate webhook-registration Edge Function.
- Configure local Supabase CLI startup with only the services required to serve Edge Functions; do not introduce database use.
- Add Deno tasks with descriptions for starting/stopping local Supabase, opening a Cloudflare tunnel, registering the webhook, and serving functions with hot reload.
- Prepare configuration for a future Cloudflare HTTPS URL without inventing or hardcoding that URL.
- Update project guidance and deployment diagrams to reflect the new runtime.

## Non-goals
- No application database client or persisted bot state. PostgreSQL may run as local Supabase CLI infrastructure because the installed CLI cannot exclude its container; the bot does not use it.
- Auth, Storage, and Realtime are not part of the bot runtime.
- No Cloudflare account provisioning or tunnel credential creation.
- No live Telegram webhook registration or live Telegram messages during tests. Remote Edge Function deployment is included only after tests/type-check pass and remote secret names are checked; never copy secret values into the repository or chat.
- No redesign of bot commands or provider behavior.

## Approaches considered
1. **Supabase Edge Functions in TypeScript (selected):** moves the HTTP boundary into Supabase, removes Hono, and fits the requested Deno task workflow.
2. Keep the Hono server and add Supabase alongside it: rejected because the bot would continue to depend on Hono and maintain two runtime boundaries.
3. Add a Supabase database-backed worker: rejected because the existing bot has no persistent state or database dependency.

## Architecture
- `telegram-webhook` is the public Telegram ingress. It validates `x-telegram-bot-api-secret-token`, parses updates, and calls shared bot handling code that dispatches the existing use cases, presents results, and replies through the Telegram Bot API. Telegram normally sends POST requests, but the handler does not explicitly check the HTTP method.
- `set-webhook` is publicly callable with `auth: "none"` and no additional authentication. It constructs the callback as `${PUBLIC_URL}/functions/v1/telegram-webhook`; the request cannot override it. On success it logs and returns the callback URL and Telegram result as `{ webhookUrl, result }`. Errors thrown by the adapter are not caught in the Edge Function handler.
- Shared adapter, application, presenter, and configuration modules live under `supabase/src/` (`adapters`, `application`, `presentation`); `supabase/functions/` contains the `telegram-webhook`, `set-webhook`, and `health` Edge Function entrypoints. Each `index.ts` exports a default `{ fetch: withSupabase({ auth: "none" }, handler) }` Edge Function. `telegram-webhook` enforces Telegram's secret header before other work; `set-webhook` is publicly callable and uses only the configured callback URL, never a URL from the request. They do not use Supabase database operations or persist bot state.
- Pin the runtime types import to `jsr:@supabase/functions-js@2.121.0/edge-runtime.d.ts` and `withSupabase` to `jsr:@supabase/server@1.10.0`, the versions resolved from the supplied example during implementation planning. Use `auth: "none"` because Telegram and the local registration script do not send Supabase publishable/secret API keys; `telegram-webhook` still requires Telegram's secret header.
- Local runtime path: Telegram → Cloudflare HTTPS tunnel → local Supabase Edge Function gateway → `telegram-webhook` → shared bot handler → use case/provider adapter → Telegram Bot API.
- The configured project URL is the remote Supabase project address. Local execution uses the local Supabase gateway URL. Neither value is treated as a secret.

## Configuration and security
- Keep `TELEGRAM_BOT_TOKEN` and `TELEGRAM_WEBHOOK_SECRET` out of source control and logs. Provide only empty placeholders in the example env file and ensure local env files are ignored.
- Keep `PUBLIC_URL` configurable as the environment-specific HTTPS origin without a trailing slash; local development sets it to the Cloudflare tunnel hostname and production uses the Supabase project origin. The `telegram-webhook` and `set-webhook` entrypoints call `validateConfig(config)` during module initialization, so missing required variables or a malformed `PUBLIC_URL` prevent those functions from starting. The independent `health` endpoint does not read or validate bot configuration. `set-webhook` appends `/functions/v1/telegram-webhook`, and the Telegram adapter validates the resulting callback.
- The webhook function authenticates Telegram updates using its secret header. Its platform JWT setting must permit Telegram to call it, so Telegram-secret validation is mandatory.
- `set-webhook` never accepts a callback URL from the request. It logs/returns the callback URL and Telegram API result; bot token and Telegram secret are not returned or logged.
- Tests use mocked fetch responses for Telegram and external provider calls.

## Supabase and Deno workflow
The root `deno.json` defines user-facing local tasks with a `description` on each task. Platform-specific task definitions are kept in `deno.windows.json` and `deno.linux.json`; both configs use the same internal task names and the dispatcher selects a config by OS:
- `dev:start` — orchestrate the tunnel, local stack, environment URL update, and webhook registration on Windows or Linux.
- `dev:up` — start the minimal local Supabase stack.
- `dev:stack:down` — stop the stack while preserving volumes.
- `dev:down` — stop the stack and tunnel.
- `dev:reset` — stop the stack and remove local volumes.
- `dev:tunnel` / `dev:tunnel:stop` — start or stop the local Cloudflare tunnel; stop uses the same Windows/Linux config dispatcher.
- `dev:webhook` — invoke the local registration function.
- `dev:fn` / `dev:fn:debug` — serve Edge Functions locally, optionally with a debugger.

The local CLI configuration must be checked against the installed Supabase CLI's supported service exclusions before execution. Do not start a DB or other services solely because a default config enables them.

## Migration and verification
1. Confirm the current module boundaries and existing tests/dependencies; identify all Node/Hono-only imports before editing.
2. Add TypeScript types and tests for the existing behavior and webhook security at the Edge Function boundary.
3. Port the app modules and adapters to Deno-compatible TypeScript imports; create `telegram-webhook`, `set-webhook`, and the independent `health` Edge Functions.
4. Add minimal CLI configuration, Deno tasks, and environment examples; remove the Hono/Node server entry point and obsolete dependencies only after the Edge path is in place.
5. Update README, `AGENTS.md`, and diagrams.
6. Run TypeScript/Deno checks and unit tests with mocked network calls; run the local Supabase CLI and verify health/HTTP cases when Docker is available. Do not register against Telegram until a user-provided Cloudflare URL and secrets are configured.
7. After checks pass, deploy all three Edge Functions with Supabase CLI to project ref `whemrtubapyowajograx`; do not register the live Telegram webhook as part of deployment.

## Acceptance criteria
- No Hono import, Hono server startup, or Hono runtime dependency remains in the bot path.
- Every bot source module uses TypeScript and runs under Supabase Edge Runtime.
- `telegram-webhook`, `set-webhook`, and `health` exist and use `jsr:@supabase/server@1.10.0` `withSupabase` with `auth: "none"`; Telegram webhook rejects a missing/wrong Telegram secret, registration only uses the configured callback URL, and health returns HTTP 200 with `{"status":"ok"}` without external calls.
- Existing command paths and fallback responses are covered by tests.
- All five requested Deno tasks have descriptions and use the local Supabase/Cloudflare workflow.
- All three Edge Functions are deployed to remote project ref `whemrtubapyowajograx` using Supabase CLI; no live Telegram webhook is registered.
- Local development starts only services required by the installed Supabase CLI; no application database dependency or persistent bot data is introduced.
