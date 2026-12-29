# Архитектура проекта и соглашения

## Обзор и запуск

Это stateless Telegram-бот на Deno 2 и Supabase Edge Functions. `supabase/functions/telegram-webhook/index.ts` принимает Telegram updates; `supabase/functions/set-webhook/index.ts` регистрирует callback в Telegram; `supabase/functions/health/index.ts` возвращает публичный health status. Данные пользователей и приложения не сохраняются; Supabase Database не используется ботом.

Пользовательские локальные задачи перечислены в корневом `deno.json`; используй только задачи, которые там определены. `dev:start` и `dev:tunnel:stop` используют platform dispatcher для Windows/Linux. Внутренние одинаково названные задачи хранятся отдельно в `deno.windows.json` и `deno.linux.json`; dispatcher выбирает конфиг по `Deno.build.os`. Полный порядок запуска находится в `docs/telegram-bot.md`.

## Слои и ответственность

- `supabase/src/config.ts` — чтение env через `Deno.env` и проверка конфигурации. Не логируй значения секретов.
- `supabase/src/presentation/telegram-webhook-handler.ts` — разбор Telegram update, выбор use case и доставка ответа через Telegram adapter; HTTP-граница находится в Edge Function `index.ts`.
- `supabase/src/presentation/telegram-response-presenter.ts` — преобразование типизированного результата use case в текстовое или фото payload; не выполняет сеть.
- `supabase/src/application/` — `convertCurrencyUseCase`, `getDogUseCase`, `getJokeUseCase`, `getWeatherUseCase`, `showCommandsUseCase`, `startUseCase`. Use case'ы валидируют ввод, координируют адаптеры и возвращают discriminated outcomes; Telegram-тексты формирует presenter.
- `supabase/src/adapters/` — клиенты Telegram, Frankfurter, Open-Meteo, JokeAPI и Dog CEO. Детали сетевых протоколов держи здесь.
- `supabase/functions/telegram-webhook/index.ts`, `set-webhook/index.ts` и `health/index.ts` — тела Edge Functions и default `fetch` exports через `withSupabase` (`jsr:@supabase/server@1.10.0`, `auth: "none"`). Telegram ingress требует Telegram secret header; `set-webhook` публично использует callback URL из конфигурации; `health` публично возвращает только `{"status":"ok"}` без конфигурации бота и внешних вызовов.
- `tests/*.test.ts` — тесты через Deno test runner; сетевые ответы подменяются, live Telegram/API вызовы в тестах запрещены.

Зависимости остаются ациклическими: presentation вызывает application; application использует adapters; adapters не импортируют presentation/application. Не добавляй прямые обращения к Supabase Database или постоянное состояние без конкретной необходимости.

## Telegram и безопасность

- `telegram-webhook` проверяет заголовок `x-telegram-bot-api-secret-token` против `TELEGRAM_WEBHOOK_SECRET`; запросы без верного секрета должны завершаться `401` до внешних вызовов.
- `set-webhook` публично доступен, но не принимает callback URL из запроса: он строит callback из `PUBLIC_URL`, добавляя `/functions/v1/telegram-webhook`. Повторные вызовы могут повторно отправить ту же регистрацию в Telegram.
- Все три Edge Function endpoint используют `verify_jwt = false`; `telegram-webhook` проверяет Telegram secret header, `set-webhook` регистрирует callback, построенный из `PUBLIC_URL`, а `health` возвращает только `{"status":"ok"}`.
- Для `PUBLIC_URL` задавай HTTPS origin без завершающего `/`, пути, query или fragment; `set-webhook` добавляет путь функции шаблонной строкой. `telegram-webhook` и `set-webhook` вызывают `validateConfig(config)` при загрузке модуля; она проверяет все обязательные env-переменные и форму `PUBLIC_URL`. `health` от конфигурации бота не зависит. Telegram adapter дополнительно проверяет HTTPS и суффикс пути callback URL.
- Секреты находятся только в локальных `supabase/functions/.env`, `supabase/functions/.env.local` или Supabase secrets, а не в `.env.example`, коде, логах или Git. Не читай и не раскрывай значения env-файлов; оба файла должны оставаться игнорируемыми Git. Не создавай `.env`/`.env.local` в корне и в `supabase/`: Supabase CLI читает их при любой команде, и `supabase secrets set` отправит их значения в production; это проверяет `scripts/check-env.ts`. CLI всегда ставит `functions/.env` выше одноимённых переменных из `config.toml`, поэтому объединённые `.env` + `.env.local` передаются функциям под именами `LOCAL_*` через `[edge_runtime.secrets]`, а `supabase/src/config.ts` предпочитает их. Каждую новую переменную функций добавляй в оба места. Не задавай `LOCAL_*` в production secrets.
- `set-webhook` безопасен для повторного вызова: не создаёт локальное состояние и повторно отправляет ту же конфигурацию Telegram.

## Тестирование и изменение

- Для проверки используй прямые команды Deno: `deno test --no-check --allow-env --allow-net --allow-read --allow-write --allow-run=deno tests` и `deno check supabase/functions/telegram-webhook/index.ts supabase/functions/set-webhook/index.ts supabase/functions/health/index.ts`.
- В тестах используй `node:test`/`node:assert/strict` compatibility API под Deno test runner; test runner запускается с `--no-check`, поэтому типы Edge Function modules проверяются отдельно через `deno check`.
- Проверяй сеть через `t.mock.method(globalThis, "fetch", ...)`; тесты не обращаются к настоящим сервисам.
- Никакой Hono-сервер, Node entrypoint, npm scripts или `PORT` больше не являются частью runtime. Health endpoint `/functions/v1/health` обслуживается отдельной Supabase Edge Function; прежнего Render/Hono `/health` endpoint нет. `PUBLIC_URL` используется только как публичная база callback URL.
- Обновляй документацию и `.puml` только при изменении фактической архитектуры; `.puml` — источник диаграмм, устаревшие SVG не считаются актуальными.
