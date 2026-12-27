# Telegram-бот на Supabase Edge Functions

Stateless Telegram-бот на TypeScript/Deno. Telegram webhook обрабатывается Supabase Edge Function; для локальной доставки используется Cloudflare Tunnel. Бот отвечает на `/start`, `/convert`, `/weather`, `/joke` и `/dog`; отдельная `health` Edge Function проверяет доступность приложения на Supabase.

## Быстрый старт

1. Установи Deno 2, Supabase CLI, Docker и `cloudflared`.
2. Скопируй `supabase/functions/.env.example` в `supabase/functions/.env` и заполни все обязательные переменные. При загрузке `telegram-webhook` и `set-webhook` вызывают `validateConfig(config)`: без `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` или корректного `PUBLIC_URL` эти функции не запустятся. Независимый `health` endpoint работает без этих переменных. `PUBLIC_URL` — HTTPS origin без завершающего `/`; код добавит путь `/functions/v1/telegram-webhook`.
3. Запусти `deno task dev:up`, затем `deno task dev:fn`.
4. В отдельном терминале запусти `deno task dev:tunnel`, а после обновления `PUBLIC_URL` выполни `deno task dev:webhook`.
5. Health endpoint доступен по `https://<public-host>/functions/v1/health` и возвращает `{"status":"ok"}`.

Полная инструкция, доступные задачи запуска, ограничения локального Supabase CLI и архитектура — в [`docs/telegram-bot.md`](docs/telegram-bot.md).
