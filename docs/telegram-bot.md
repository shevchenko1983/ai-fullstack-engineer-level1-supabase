# Telegram-бот на Supabase Edge Functions

Бот принимает Telegram updates через Supabase Edge Function `telegram-webhook` и отвечает на `/start`, `/convert`, `/weather`, `/joke` и `/dog`. Валюты берутся из Frankfurter, погода — из Open-Meteo, шутки — из JokeAPI, фотографии собак — из Dog CEO API. Бот не хранит данные пользователя и не использует Supabase Database.

## Среда и конфигурация

Нужны Deno 2, Supabase CLI, Docker и Cloudflare `cloudflared`. Скопируй `.env.example` в игнорируемый `.env.local`; не добавляй туда секреты в Git и не вставляй их в исходники.

- `TELEGRAM_BOT_TOKEN` — токен бота.
- `TELEGRAM_WEBHOOK_SECRET` — секрет, который Telegram присылает в `x-telegram-bot-api-secret-token`.
- `TELEGRAM_SETUP_SECRET` — отдельный секрет для локальной регистрации webhook через `x-telegram-setup-secret`.
- `TELEGRAM_WEBHOOK_URL` — полный HTTPS callback URL вида `https://<Cloudflare-host>/functions/v1/telegram-webhook`; заполняется после запуска туннеля.
- `SUPABASE_PROJECT_URL` — адрес целевого удалённого проекта `https://whemrtubapyowajograx.supabase.co`; локальные задачи не деплоят в него.

Не логируй секреты, заголовки авторизации или тело Telegram update. В ответах обработчика выводятся только общие статусы.

## Локальный запуск

1. Запусти локальные сервисы: `deno task supabase:start`.
2. В отдельном терминале запусти функции: `deno task functions:serve`. Функции автоматически перезагружаются при изменении исходников. После изменения `.env.local` перезапусти эту задачу.
3. Открой Cloudflare Quick Tunnel в отдельном терминале: `deno task cloudflare:tunnel`. Туннель направлен на локальный Supabase gateway `127.0.0.1:54321`.
4. Возьми напечатанный Cloudflare HTTPS hostname и запиши полный `TELEGRAM_WEBHOOK_URL` в `.env.local`, добавив `/functions/v1/telegram-webhook`. Перезапусти `functions:serve`, чтобы функция подхватила значение.
5. Зарегистрируй адрес в Telegram: `deno task telegram:webhook:register`. Задача вызывает локальную `set-webhook` с `TELEGRAM_SETUP_SECRET`; повторная регистрация тех же настроек безопасна.
6. Останови локальный стек командой `deno task supabase:stop`.

Локальный Supabase CLI v3.7.0 не предлагает исключить контейнер PostgreSQL через `supabase start --exclude`; поэтому стартовая задача оставляет его как CLI-инфраструктуру вместе с gateway/Kong и Edge Runtime. Бот к БД не подключается, миграций/seed-данных и постоянного состояния нет. Auth, Realtime, Storage, Studio, SMTP, Analytics и прочие ненужные сервисы исключены или отключены.

## Deno tasks

- `deno task supabase:start` — минимальный локальный Supabase stack для gateway и Edge Runtime.
- `deno task supabase:stop` — остановить локальный stack.
- `deno task cloudflare:tunnel` — открыть HTTPS Quick Tunnel к локальному gateway.
- `deno task functions:serve` — локально обслуживать Edge Functions с hot reload.
- `deno task telegram:webhook:register` — вызвать защищённую регистрацию Telegram webhook.
- `deno task test` — запустить поведенческие тесты с подменённой сетью.
- `deno task check` — проверить TypeScript Edge Functions и helper script.

У каждой задачи есть описание; список можно посмотреть командой `deno task`.

## Удалённый деплой Edge Functions

После `deno task test` и `deno task check` задеплой обе функции в целевой проект:

- `supabase functions deploy telegram-webhook set-webhook --remote=whemrtubapyowajograx --no-verify-jwt --use-api`
- `supabase functions list --remote=whemrtubapyowajograx` — проверить, что обе функции появились.

Перед использованием проверь, что Telegram-секреты заданы в Supabase Secrets; значения не выводи в терминал, Git или чат. Деплой не регистрирует webhook в Telegram — для этого отдельно нужен реальный Cloudflare HTTPS URL.

## Edge Functions и безопасность

- Оба `index.ts` экспортируют `fetch` через `withSupabase` из `jsr:@supabase/server@1.10.0` с `auth: "none"`: Telegram и локальный скрипт не передают Supabase API keys. Supabase gateway JWT-проверка отключена; вместо неё `telegram-webhook` требует `x-telegram-bot-api-secret-token`, а `set-webhook` — `x-telegram-setup-secret`.
- `telegram-webhook` валидирует update, запускает use case и отправляет ответ в Telegram. `set-webhook` валидирует HTTPS callback и вызывает Telegram `setWebhook`; без верного setup secret регистрацию не запускает.
- Исходящие запросы к Telegram и внешним API выполняются напрямую через `fetch`; тесты используют стабированные ответы и не отправляют реальные сообщения.

## Команды

- `/start` — приветствие и примеры.
- `/convert 100 USD EUR` — конвертация суммы; коды валют — по три буквы.
- `/weather London` — текущая погода для города.
- `/joke [категория]` — безопасная шутка; категории: `Any`, `Misc`, `Programming`, `Dark`, `Pun`, `Spooky`, `Christmas`.
- `/dog` — случайное фото собаки.

Неизвестная команда и обычный текст показывают список команд. Некорректный ввод и ошибки внешних API получают предусмотренные ответы; при отказе Telegram отправить фото/результат используется текстовый fallback.

## Структура

- `supabase/functions/telegram-webhook/index.ts` — Telegram ingress.
- `supabase/functions/set-webhook/index.ts` — endpoint регистрации webhook.
- `supabase/src/presentation/` — обработка Telegram updates и presenter; HTTP Edge Function bodies находятся в `index.ts`.
- `supabase/src/application/` — use case'ы команд.
- `supabase/src/adapters/` — Telegram и внешние API.
- `supabase/src/config.ts` и `types.ts` — конфигурация и типизированные контракты.
- `supabase/functions/` — только entrypoints `telegram-webhook` и `set-webhook`.
- `scripts/register-webhook.ts` — локальный вызов `set-webhook`.
- `tests/*.test.ts` — поведенческие тесты.

Актуальные архитектурные схемы и use-case диаграммы находятся в `docs/*.puml` и `docs/use-cases/`. SVG-экспорты удалены, потому что были устаревшими; локального PlantUML renderer нет.
