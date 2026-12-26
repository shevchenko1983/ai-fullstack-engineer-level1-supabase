# Telegram-бот на Supabase Edge Functions

Stateless Telegram-бот на TypeScript/Deno. Telegram webhook обрабатывается Supabase Edge Function; для локальной доставки используется Cloudflare Tunnel. Бот отвечает на `/start`, `/convert`, `/weather`, `/joke` и `/dog`.

## Быстрый старт

1. Установи Deno 2, Supabase CLI, Docker и `cloudflared`.
2. Скопируй `.env.example` в `.env.local` и заполни три Telegram-секрета/токена. После запуска Cloudflare Tunnel добавь `TELEGRAM_WEBHOOK_URL` как полный callback URL `https://<host>/functions/v1/telegram-webhook`.
3. Запусти `deno task supabase:start` и `deno task functions:serve`.
4. В отдельном терминале запусти `deno task cloudflare:tunnel`, затем `deno task telegram:webhook:register`.

Полная инструкция, команды, ограничения локального Supabase CLI и архитектура — в [`docs/telegram-bot.md`](docs/telegram-bot.md).

Проверки: `deno task test` и `deno task check`.
