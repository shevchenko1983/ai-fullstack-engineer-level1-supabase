# PUBLIC_URL webhook callback Implementation Plan

> **Archived implementation plan:** This plan's checkboxes record an earlier implementation approach and are not a current task list. The delivered `set-webhook` handler builds the callback inline; current behavior is in `docs/telegram-bot.md` and `supabase/functions/set-webhook/index.ts`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Telegram callback from each environment's `PUBLIC_URL` so dev and production share the same URL rule.

**Architecture:** `supabase/src/config.ts` validates `PUBLIC_URL`; `set-webhook` appends `/functions/v1/telegram-webhook` and registers that callback.

**Tech Stack:** Deno 2, TypeScript, Supabase Edge Functions, Deno test runner.

**Spec:** `docs/superpowers/specs/2026-12-26-public-url-webhook-design.md`

## Global Constraints

- Both Edge Functions remain `withSupabase({ auth: "none" })`.
- `PUBLIC_URL` is an environment-specific HTTPS origin; the callback suffix is `/functions/v1/telegram-webhook`.
- The base must not contain credentials, a non-root path, query, or fragment. A trailing slash is accepted.
- Tests stub `fetch`; do not call Telegram or register a live webhook.
- Do not print, read, commit, or modify secret values.

## Review Focus

- Missing or blank `PUBLIC_URL` must be rejected by configuration validation.
- Malformed and non-HTTPS base URLs must not produce an accepted callback.
- A trailing slash on a valid base must not create a double slash in the callback.
- A base URL containing credentials, a path, query, or fragment must not silently produce a surprising callback.
- `set-webhook` must build the callback from `PUBLIC_URL`, not accept a URL from request input.

---

### Task 1: Derive and validate callback configuration

**Files:**
- Modify: `supabase/src/config.ts`
- Modify: `supabase/functions/set-webhook/index.ts`
- Modify: `tests/config.test.ts`
- Modify: `tests/set-webhook.test.ts`

**Interfaces:**
- Environment input: `PUBLIC_URL`.
- `set-webhook` constructs the callback inline with `new URL("/functions/v1/telegram-webhook", config.PUBLIC_URL)` after validating the base origin.

- [ ] Add failing tests for valid base derivation, trailing-slash normalization, missing/blank base, malformed URL, non-HTTPS URL, and a base with credentials/path/query/fragment.
- [ ] Run `deno test --no-check --allow-env --allow-net tests/config.test.ts tests/set-webhook.test.ts` and confirm the new cases fail for the expected reason.
- [ ] Implement the callback builder and update configuration validation and `set-webhook` to consume only `PUBLIC_URL`.
- [ ] Run targeted tests, then `deno test --no-check --allow-env --allow-net tests`.
- [ ] Type-check: `deno check supabase/functions/telegram-webhook/index.ts supabase/functions/set-webhook/index.ts`.

### Task 2: Update environment examples and all project documentation

**Files:**
- Modify: `supabase/functions/.env.example`
- Modify: `README.md`
- Modify: `docs/telegram-bot.md`
- Modify: `AGENTS.md`
- Modify: `docs/specs/telegram-supabase-edge-migration-design.md`
- Modify: `docs/deployment-local.puml`
- Modify: `docs/telegram-bot-components.puml`
- Modify: migration and callback design plans under `docs/superpowers/`

- [ ] Document `PUBLIC_URL` as the environment-specific HTTPS origin and remove old callback-variable references.
- [ ] Explain that local `dev:start` writes the tunnel origin into `PUBLIC_URL`, while production uses the Supabase project origin.
- [ ] Update historical plans/diagrams so the obsolete variable name does not remain in project text.
- [ ] Run a project-wide search for the obsolete name, excluding private env files.
- [ ] Run `git diff --check`.

### Task 3: Refresh remote secrets

**Files:**
- Remote Supabase project: `whemrtubapyowajograx`

- [ ] Upload the current environment entries from `supabase/functions/.env` with `supabase secrets set --env-file ... --remote=whemrtubapyowajograx` without printing values.
- [ ] Do not deploy Edge Function source or register the live Telegram webhook unless separately authorized.
