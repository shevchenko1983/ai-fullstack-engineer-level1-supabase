# Telegram Bot Feedback Remediation Implementation Plan

> **Superseded historical plan:** This describes the former Node/Hono/Render runtime and is retained as an archive only. Current runtime behavior is documented in `docs/telegram-bot.md` and the source under `supabase/`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve every item in the Telegram bot feedback while keeping runtime behavior, documentation, tests, and deployment configuration consistent.

**Architecture:** Keep `src/config.mjs` as a leaf module. Move Telegram-facing response formatting out of application use cases into the presentation layer; have use cases return explicit results and let the router/presenter deliver them through the Telegram adapter. Add architecture and deployment diagrams that describe the actual runtime and environment-specific topology, then align specs to the original issued assignments rather than reverse-engineering them from implementation.

**Tech Stack:** Node.js ES modules, Hono, Node test runner, PlantUML C4-PlantUML, Render Blueprint YAML.

**Spec:** User-provided feedback plus the original issued `03-joke` and `04-dog` assignment texts supplied in this conversation. Use those texts as the source of truth; do not infer original requirements from the implementation.

## Global Constraints

- Preserve the existing request boundary: `GET /health`, `POST /telegram/webhook`, webhook secret validation, and current HTTP error behavior unless a specific feedback item requires a change.
- Keep `src/config.mjs` free of imports; never read or expose `.env` values.
- Keep external-service protocol details in `src/adapters/`; do not introduce cycles.
- Add/update `tests/*.test.mjs` and run `npm test` after related changes.
- Do not commit or overwrite the user's existing modification in `docs/superpowers/plans/2026-12-12-dev-prod-config.md`.
- Do not invent requirements for `03-joke` or `04-dog`; compare the docs and code with the actual issued task text.
- Confirm `render.yaml` property names and semantics against current Render Blueprint documentation before editing deployment settings.

## Review Focus

- Telegram rejects `sendPhoto`: verify a text fallback is attempted, and that a second delivery failure still reaches the router as HTTP 502.
- `/dog` with any extra words: verify the words are ignored and a photo is still fetched and sent, as required by `04-dog`.
- `/convert` result delivery rejects: verify its catch branch runs and attempts the documented fallback.
- Startup with missing required production configuration: verify it fails before serving/registering a webhook and does not print secret values.
- Presenter result variants (text/photo and empty/ignored): verify no unsupported result reaches Telegram as malformed payload.

---

### Task 1: Capture original task requirements and correct specifications

**Files:**
- Read: original issued `03-joke` and `04-dog` task statements supplied by the user or located in the course task source.
- Modify: `docs/specs/get-joke.md`
- Modify: `docs/specs/get-dog.md`
- Modify: any other use-case specs only where this feedback identifies a contradiction, notably `docs/specs/convert-currency.md`
- Test: documentation review against the original statements and implemented behavior

**Interfaces:**
- Consumes: the original, issued assignment texts; current code and feedback.
- Produces: specs whose requirements are sourced from the issued tasks, with implementation-specific behavior clearly distinguished from original requirements.

- [ ] Compare every relevant requirement in the supplied `03-joke` and `04-dog` texts with `docs/specs/get-joke.md` and `docs/specs/get-dog.md`; mark original requirements vs. implementation decisions distinctly.
- [ ] Correct `docs/specs/convert-currency.md` so send rejection handling matches the intended and tested `await`/catch behavior.
- [ ] Re-read each changed spec and verify it contains no requirement inferred solely from implementation.

### Task 2: Separate application results from Telegram response formatting

**Files:**
- Create: `src/presentation/telegram-*-presenter.mjs` module(s), named consistently with the repository's presenter convention.
- Modify: `src/application/*-use-case.mjs`
- Modify: `src/presentation/telegram-message-router.mjs`
- Test: `tests/telegram-message-router.test.mjs` and focused tests for any pure presenter module

**Interfaces:**
- Consumes: existing use-case inputs and adapter results.
- Produces: explicit use-case result values; presenter converts those values to Telegram-ready text/photo payloads; router delegates delivery to `telegramApiClient`.

- [ ] Add failing tests that prove response text/formatting is supplied by presentation, not embedded in use-case modules, while preserving all current command behavior.
- [ ] Define typed-by-convention result shapes for text, photo, and ignored/no-response outcomes; use only the variants needed by current commands.
- [ ] Implement presenter formatting and router delivery without introducing imports from presentation into application or adapter layers.
- [ ] Run focused router/presenter tests; verify output and HTTP statuses remain correct.

### Task 3: Fix Telegram command and delivery edge cases

**Files:**
- Modify: `src/application/get-dog-use-case.mjs` or the post-presenter equivalent
- Modify: `src/application/convert-currency-use-case.mjs` or the post-presenter equivalent
- Modify: `src/application/start-use-case.mjs` and/or its presenter
- Modify: `tests/telegram-message-router.test.mjs`
- Modify: relevant use-case specs

**Interfaces:**
- Consumes: the result/presenter contract from Task 2.
- Produces: `/dog` extra words are ignored while the photo is still fetched/sent; failed photo delivery attempts `⚠️ Не получилось отправить фото, попробуй ещё раз.`; `/start` and the command list advertise the supported commands; any non-command text gets the default response beginning `Рад буду помочь, выбери команду:`; joke invalid-input/category/service failures use the exact responses from `03-joke`; currency delivery rejection follows the documented fallback/502 behavior.

- [ ] Add a failing test for `/dog пожалуйста`: assert the argument is ignored and the photo request/send still happens.
- [ ] Add a failing test where `sendPhoto` fails but `sendMessage` succeeds: assert the exact `04-dog` fallback text reaches the user.
- [ ] Add a failing test where both photo and fallback delivery fail: assert the webhook returns HTTP 502.
- [ ] Add a failing test that `/start` includes all supported capabilities and examples from `03-joke` and `04-dog`.
- [ ] Add a failing test for plain text (for example `привет`): assert the default response begins `Рад буду помочь, выбери команду:` and lists all commands, including `/start` and `/dog`.
- [ ] Add joke tests for extra words, an unknown/empty category, and service failure; assert the exact responses specified in `03-joke`.
- [ ] Add a failing test for rejected currency-result delivery; confirm the catch path attempts its fallback, and a rejected fallback returns HTTP 502.
- [ ] Apply minimal fixes, then run all affected tests and `npm test`.

### Task 4: Validate required startup configuration and Render health/build settings

**Files:**
- Modify: `index.mjs`
- Modify: `src/config.mjs` only if needed while preserving its leaf-module constraint
- Modify: `render.yaml`
- Test: `tests/config.test.mjs`, `tests/telegram-api-client.test.mjs`, and/or a startup-focused test

**Interfaces:**
- Consumes: `PORT`, `PUBLIC_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` from environment.
- Produces: clear fail-fast startup validation for required deployment values without exposing values; Render build filtering and `/health` health check settings.

- [ ] Add failing checks for missing required production settings and assert startup does not begin serving/registering the webhook.
- [ ] Implement startup validation before server startup; keep development defaults only where deliberately required and never log secret contents.
- [ ] Verify `render.yaml` syntax and semantics against current Render Blueprint documentation, then add the appropriate `buildFilter` and `healthCheckPath: /health` settings.
- [ ] Fix the already-failing `setWebhook rejects non-HTTPS tunnel addresses` test by enforcing HTTPS before making a Telegram request.
- [ ] Run config/startup and adapter tests plus `npm test`; validate the YAML parses with an available project tool if one exists.

### Task 5: Complete C4 and deployment documentation

**Files:**
- Create: `docs/telegram-bot-context.puml`
- Create: `docs/telegram-bot-containers.puml`
- Create: `docs/deployment-local.puml`
- Create: `docs/deployment-production.puml`
- Modify: `docs/telegram-bot-components.puml`
- Modify: `docs/use-cases/*.puml` and generated `.svg` files as necessary

**Interfaces:**
- Consumes: verified application/container structure, actual `index.mjs` startup behavior, Render configuration, and post-implementation presenter boundaries.
- Produces: distinct System Context, Container, Components, per-scenario dynamic, local deployment, and production deployment diagrams with labels matching the implementation.

- [ ] Create C4 System Context and Container diagrams; keep the existing component diagram at the component level.
- [ ] Review each use-case dynamic diagram against real control flow, including presenter, ignored input, fallback delivery, and final HTTP status.
- [ ] Create a local deployment diagram showing Node process, environment configuration, local port, tunnel, Telegram webhook registration, and external APIs.
- [ ] Create a production deployment diagram showing Render service, environment variables (names only), health check, Telegram webhook ingress, and external APIs.
- [ ] Regenerate rendered SVGs using the established repository workflow and check that all diagram sources render successfully.

### Task 6: Final consistency and verification

**Files:**
- Review: all modified source, tests, specs, diagrams, and `render.yaml`

- [ ] Run `npm test` and record the actual output.
- [ ] Check that no use case contains Telegram response copy/formatting after presenter extraction.
- [ ] Compare each changed diagram and spec against actual source and original task text.
- [ ] Confirm working-tree changes do not discard or alter the pre-existing modification to `docs/superpowers/plans/2026-12-12-dev-prod-config.md`.
