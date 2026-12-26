# Telegram-бот на Supabase Edge Functions

Stateless Telegram-бот на TypeScript/Deno. Telegram webhook обрабатывается Supabase Edge Function; для локальной доставки используется Cloudflare Tunnel. Бот отвечает на `/start`, `/convert`, `/weather`, `/joke` и `/dog`.

## Быстрый старт

1. Установи Deno 2, Supabase CLI, Docker и `cloudflared`.
2. Скопируй `.env.example` в `.env.local` и заполни три Telegram-секрета/токена. После запуска Cloudflare Tunnel добавь `TELEGRAM_WEBHOOK_URL` как полный callback URL `https://<host>/functions/v1/telegram-webhook`.
3. Запусти `deno task dev:up`, затем `deno task dev:fn`.
4. В отдельном терминале запусти `deno task dev:tunnel`, а после обновления `PUBLIC_URL` выполни `deno task dev:webhook`.

Полная инструкция, доступные задачи запуска, ограничения локального Supabase CLI и архитектура — в [`docs/telegram-bot.md`](docs/telegram-bot.md).
