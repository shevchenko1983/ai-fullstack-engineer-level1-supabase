# Health Edge Function Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Add a public Supabase health endpoint that returns HTTP 200 and `{"status":"ok"}` without reading bot secrets or calling external services.

**Architecture:** Add a separate Edge Function using the project's pinned `withSupabase` wrapper and disable JWT verification for its route. Keep it independent of bot config and existing use cases; update active docs and C4 diagrams to show this third function, without reviving the old Render runtime.

**Tech Stack:** Deno 2, Supabase Edge Functions, `jsr:@supabase/server@1.10.0`, Deno test runner, PlantUML C4-PlantUML v2.12.0.

**Spec:** `docs/superpowers/specs/2026-12-27-health-edge-function-design.md`

## Global Constraints

- Use `withSupabase({ auth: "none" })` and `[functions.health] verify_jwt = false`.
- Return HTTP 200 with exactly the JSON object `{ "status": "ok" }`.
- Do not read secrets, invoke `validateConfig()`, or make external service requests.
- Do not reintroduce a Node, Hono, Render, or standalone server runtime.

## Review Focus

- GET request → status 200 and JSON `{ "status": "ok" }`.
- Non-GET request → same status and JSON; the spec does not restrict methods.
- Missing bot env variables → health endpoint still imports and responds, since it is independent of bot config.
- External services unavailable → health response remains unchanged and makes no fetch call.
- Response contains no secrets or extra health claims → assert exact parsed JSON shape.

---

### Task 1: Add independent health Edge Function

**Files:**
- Create: `supabase/functions/health/index.ts`
- Modify: `supabase/config.toml`
- Test: `tests/health.test.ts`
- Modify: `README.md`
- Modify: `docs/telegram-bot.md`
- Modify: `AGENTS.md`
- Modify: `docs/specs/telegram-supabase-edge-migration-design.md`
- Modify: `docs/telegram-bot-context.puml`
- Modify: `docs/telegram-bot-containers.puml`
- Modify: `docs/telegram-bot-components.puml`
- Modify: `docs/deployment-local.puml`
- Modify: `docs/deployment-production.puml`

**Interfaces:**
- Consumes: the existing `withSupabase` Edge Function pattern.
- Produces: `health` Edge Function at `/functions/v1/health`; all requests return HTTP 200 with `{ "status": "ok" }`.

- [x] **Step 1: Write a failing health endpoint test**

  Test GET and POST requests. Assert status 200, JSON exactly `{ status: "ok" }`, and that a stubbed global `fetch` is never called.

- [x] **Step 2: Run the health test to verify RED**

  Run: `deno test --no-check --allow-env --allow-net --allow-read tests/health.test.ts`
  Expected: FAIL because the health Edge Function does not exist yet.

- [x] **Step 3: Implement the endpoint and route configuration**

  Create `supabase/functions/health/index.ts` using `withSupabase({ auth: "none" })` and an `async` handler returning `Response.json({ status: "ok" })`. Add `[functions.health]` with `verify_jwt = false` to `supabase/config.toml`. Do not import bot config or adapters.

- [x] **Step 4: Run the health test to verify GREEN**

  Run: `deno test --no-check --allow-env --allow-net --allow-read tests/health.test.ts`
  Expected: GET and POST pass; response body is exactly `{ status: "ok" }`; no fetch call occurs.

- [x] **Step 5: Update active documentation and C4 diagrams**

  Document the public route `/functions/v1/health` and its limited liveness meaning. Show `health` as a third Edge Function in context, container, component, local-deployment, and production-deployment diagrams; use an external health-check caller for the HTTPS relationship. Do not edit historical Render plans.

- [x] **Step 6: Run full verification**

  Run: `deno test --no-check --allow-env --allow-net --allow-read tests`
  Expected: all tests pass.

  Run: `deno check supabase/functions/telegram-webhook/index.ts supabase/functions/set-webhook/index.ts supabase/functions/health/index.ts`
  Expected: all three entrypoints check successfully.

  Run: `git diff --check`
  Expected: no whitespace errors.
