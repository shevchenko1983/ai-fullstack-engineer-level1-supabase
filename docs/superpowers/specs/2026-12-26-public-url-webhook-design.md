# Public URL webhook callback — Design

## Intent

Use one callback rule in development and production. Each environment supplies its own public base URL; the application appends the stable Supabase function path.

## Approaches

1. **Selected: compose in the Edge Function.** Read the environment-specific `PUBLIC_URL` base and append `/functions/v1/telegram-webhook` in `set-webhook/index.ts` with a template string. The adapter validates and sends the full callback to Telegram.
2. Store the complete callback independently in every environment file/secret. This is simpler at runtime but duplicates the path and can drift between environments.

## Design

- `PUBLIC_URL` is the environment-specific HTTPS origin (for example, the Supabase project URL in production or the Cloudflare tunnel hostname in local development).
- `supabase/src/config.ts` validates the HTTPS origin; `set-webhook/index.ts` appends `/functions/v1/telegram-webhook` directly to the configured value before calling Telegram.
- Set the base origin without a trailing slash; the endpoint appends the path verbatim.
- Update config tests and local setup documentation to cover derivation from `PUBLIC_URL`, including missing/invalid bases.
- Do not register a live Telegram webhook as part of the config change.
