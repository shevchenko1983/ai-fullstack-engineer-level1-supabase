# Health Edge Function — Design

## Intent

Expose a small public endpoint that confirms the bot has an active Supabase Edge Function deployment rather than relying on the retired Render host.

## Design

- Add a third Supabase Edge Function at `supabase/functions/health/index.ts`.
- Wrap it with `withSupabase({ auth: "none" })` and set `[functions.health] verify_jwt = false` in `supabase/config.toml`.
- Return HTTP 200 with the short JSON body `{"status":"ok"}`. The handler makes no external requests, reads no secrets, and does not call `validateConfig()`; this endpoint reports function availability only.
- Add an isolated test for the status and JSON body, then update active runtime docs and C4 diagrams to show the third Edge Function. Historical Render plans remain unchanged.

## Alternatives

- Add a health route to `telegram-webhook`: rejected because the requested endpoint is a distinct third Edge Function.
- Reintroduce a Render/Hono health route: rejected because the runtime is Supabase Edge Functions and the endpoint must prove that deployment path.
