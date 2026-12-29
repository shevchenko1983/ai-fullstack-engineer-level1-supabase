# Telegram-бот на Supabase Edge Functions

Бот принимает Telegram updates через Supabase Edge Function `telegram-webhook` и отвечает на `/start`, `/convert`, `/weather`, `/joke` и `/dog`. Отдельная публичная Edge Function `health` по `/functions/v1/health` возвращает `{"status":"ok"}` как проверку доступности на Supabase. Валюты берутся из Frankfurter, погода — из Open-Meteo, шутки — из JokeAPI, фотографии собак — из Dog CEO API. Бот не хранит данные пользователя и не использует Supabase Database.

## Среда и конфигурация

Нужны Deno 2, Supabase CLI, Docker и Cloudflare `cloudflared`. Скопируй `supabase/functions/.env.example` в игнорируемый `supabase/functions/.env`; не добавляй секреты в Git и не вставляй их в исходники. Для локального запуска с отдельным Telegram-ботом создай игнорируемый `supabase/functions/.env.local` и укажи в нём локальный `TELEGRAM_BOT_TOKEN`. Deno загружает `.env` первым и `.env.local` вторым: совпадающие ключи берутся из `.env.local`, остальные — из `.env`. Если `.env.local` отсутствует, Deno предупредит об этом, но продолжит с `.env`. Supabase CLI сам читает `functions/.env` и ставит его выше остальных источников, поэтому секция `[edge_runtime.secrets]` в `supabase/config.toml` передаёт функциям объединённые значения под именами `LOCAL_*`, а `supabase/src/config.ts` сначала берёт их; новую переменную нужно добавить в оба места. В production `LOCAL_*` не задавай: там используются обычные имена. Не создавай `.env` и `.env.local` в корне проекта и в `supabase/`: CLI читает их при любой команде, и `supabase secrets set` отправит локальные значения в production. `dev:start`, `dev:up` и `dev:fn` в таком случае остановятся с подсказкой, как и при отсутствии `supabase/functions/.env`. По той же причине не запускай `supabase secrets set` в терминале, где экспортированы локальные значения этих переменных. Не добавляй в `.env.local` `PUBLIC_URL`, если хочешь, чтобы `dev:start` обновлял его адресом текущего туннеля. После изменения `.env.local`, если стек уже запущен через `dev:start`, перезапусти его командой `deno task dev:start --restart`: обычный запуск проверяет изменения в `.env`, но не отслеживает изменения override-файла. Production-конфигурация этой локальной настройкой не меняется.

- `TELEGRAM_BOT_TOKEN` — токен бота.
- `TELEGRAM_WEBHOOK_SECRET` — секрет, который Telegram присылает в `x-telegram-bot-api-secret-token`.
- `PUBLIC_URL` — HTTPS origin текущего окружения без завершающего `/`. Локально это hostname Cloudflare tunnel, в production — URL Supabase-проекта. Код добавляет `/functions/v1/telegram-webhook`. Entry point'ы `telegram-webhook` и `set-webhook` вызывают `validateConfig(config)` при загрузке модуля: она проверяет наличие `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` и `PUBLIC_URL`, а также форму origin. Независимая `health` функция эту конфигурацию не читает. Telegram adapter дополнительно проверяет HTTPS и суффикс пути итогового callback URL.

Не логируй секреты, заголовки авторизации или тело Telegram update. `telegram-webhook` возвращает общие статусы без тела update. Публичный `set-webhook` логирует и возвращает callback URL и результат Telegram API; bot token и Telegram secret не включаются в этот ответ.

## Локальный запуск

1. Запусти локальный стек: `deno task dev:up`.
2. В отдельном терминале запусти функции: `deno task dev:fn`. Функции автоматически перезагружаются при изменении исходников. Задачи загружают `.env` первым и необязательный `.env.local` вторым; при совпадении ключа локальное значение выигрывает.
3. Открой Cloudflare Quick Tunnel в отдельном терминале: `deno task dev:tunnel`. Туннель направлен на локальный Supabase gateway `127.0.0.1:54321`.
4. Запиши Cloudflare HTTPS origin без завершающего `/` в `PUBLIC_URL` в `supabase/functions/.env` (без пути функции). Оставь `PUBLIC_URL` в `.env.local` только если намеренно хочешь переопределить адрес туннеля. Перезапусти `dev:fn`, чтобы функция подхватила значение.
5. Зарегистрируй адрес в Telegram: `deno task dev:webhook`. Локальная `set-webhook` добавляет к `PUBLIC_URL` путь `/functions/v1/telegram-webhook`; повторная регистрация тех же настроек безопасна.
6. Останови стек и туннель командой `deno task dev:down`.

Локальный Supabase CLI v3.7.0 не предлагает исключить контейнер PostgreSQL через `supabase start --exclude`; поэтому стартовая задача оставляет его как CLI-инфраструктуру вместе с gateway/Kong и Edge Runtime. Бот к БД не подключается, миграций/seed-данных и постоянного состояния нет. Auth, Realtime, Storage, Studio, SMTP, Analytics и прочие ненужные сервисы исключены или отключены.

## Deno tasks

- `deno task dev:start` — полный идемпотентный запуск стека, туннеля и webhook на Windows и Linux; принимает `--restart` и `--no-webhook`. Dispatcher автоматически выбирает `deno.windows.json` или `deno.linux.json`; пользовательские команды одинаковы для обеих ОС.
- `deno task dev:up` — запустить локальный Supabase stack.
- `deno task dev:stack:down` — остановить stack, сохранив volumes.
- `deno task dev:down` — остановить stack и туннель.
- `deno task dev:reset` — остановить stack и удалить локальные volumes.
- `deno task dev:tunnel` — открыть Cloudflare Quick Tunnel.
- `deno task dev:tunnel:stop` — остановить только туннель к `127.0.0.1:54321` на Windows или Linux через platform dispatcher.
- `deno task dev:webhook` — вызвать регистрацию настроенного Telegram webhook.
- `deno task dev:fn` — локально обслуживать Edge Functions с hot reload.
- `deno task dev:fn:debug` — запустить функции с V8 debugger.

Список пользовательских задач и их описания можно посмотреть командой `deno task`; внутренние платформенные команды в него не входят. Их определения лежат в `deno.windows.json` и `deno.linux.json` и выбираются автоматически. Проверка тестов и типов выполняется прямыми командами Deno.

## Удалённый деплой Edge Functions

После проверки тестов и типов прямыми командами Deno задеплой все три функции в целевой проект:

- `supabase functions deploy telegram-webhook set-webhook health --remote=whemrtubapyowajograx --no-verify-jwt --use-api`
- `supabase functions list --remote=whemrtubapyowajograx` — проверить, что появились `telegram-webhook`, `set-webhook` и `health`.

Перед использованием проверь, что Telegram-секреты заданы в Supabase Secrets; значения не выводи в терминал, Git или чат. Деплой не регистрирует webhook в Telegram — для этого отдельно нужен реальный Cloudflare HTTPS URL.

## Edge Functions и безопасность

- Все три `index.ts` экспортируют `fetch` через `withSupabase` из `jsr:@supabase/server@1.10.0` с `auth: "none"`. Supabase gateway JWT-проверка отключена; `telegram-webhook` требует `x-telegram-bot-api-secret-token`, а `health` не требует секрета.
- `telegram-webhook` проверяет Telegram secret header, затем разбирает update, запускает use case и отправляет ответ в Telegram. Telegram обычно отправляет POST; код не делает отдельной проверки HTTP-метода.
- `set-webhook` публично доступен без дополнительной аутентификации. Он формирует callback строкой `${PUBLIC_URL}/functions/v1/telegram-webhook`, не принимает URL из запроса, логирует callback URL и результат Telegram API и возвращает `{ webhookUrl, result }`. Ошибки из адаптера в `index.ts` не перехватываются.
- Исходящие запросы к Telegram и внешним API выполняются напрямую через `fetch`; тесты используют стабированные ответы и не отправляют реальные сообщения.

`health` отвечает HTTP 200 и JSON `{"status":"ok"}` на запросы любого HTTP-метода. Endpoint не читает конфигурацию бота и не проверяет Telegram или внешние API, поэтому подтверждает только доступность Edge Function в Supabase, а не состояние зависимостей.

## Команды

- `/start` — приветствие и примеры.
- `/convert 100 USD EUR` — конвертация суммы; коды валют — по три буквы.
- `/weather London` — текущая погода для города.
- `/joke [категория]` — безопасная шутка; категории: `Any`, `Misc`, `Programming`, `Dark`, `Pun`, `Spooky`, `Christmas`.
- `/dog` — случайное фото собаки.

Неизвестная команда и обычный текст показывают список команд. Некорректный ввод и ошибки внешних API получают предусмотренные ответы. Если Telegram не принял фото `/dog` или текстовый результат `/convert`, бот пробует отправить текстовый fallback; у остальных ответов fallback не задан, и ошибка доставки приводит к HTTP 502.

## Структура

- `supabase/functions/telegram-webhook/index.ts` — Telegram ingress.
- `supabase/functions/set-webhook/index.ts` — endpoint регистрации webhook.
- `supabase/src/presentation/` — обработка Telegram updates и presenter; HTTP Edge Function bodies находятся в `index.ts`.
- `supabase/src/application/` — use case'ы команд.
- `supabase/src/adapters/` — Telegram и внешние API.
- `supabase/src/config.ts` и `types.ts` — конфигурация и типизированные контракты.
- `supabase/functions/` — entrypoints `telegram-webhook`, `set-webhook` и `health`.
- `tests/*.test.ts` — поведенческие тесты.

Актуальные архитектурные схемы и use-case диаграммы находятся в `docs/*.puml` и `docs/use-cases/`. SVG-экспорты удалены, потому что были устаревшими; локального PlantUML renderer нет.
