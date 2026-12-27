# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Commands flow to run Docker stack for local development:
deno task dev:up - Starts the Supabase local development environment, including Postgres, the API, and the Studio dashboard.

deno task dev:down - Stops the Supabase local development environment.

deno task dev:tunnel - Starts a tunnel to your local Supabase instance, allowing you to access it from the internet.

deno task dev:webhook - Starts a webhook server that can receive events from your local Supabase instance.

OR:
deno task dev:start - Starts the Supabase local development environment without rebuilding the Docker images.
Туннель. Если процесс уже запущен - берётся его адрес. Иначе туннель стартует в фоне и живёт после закрытия терминала.
PUBLIC_URL в supabase/functions/.env приводится к адресу туннеля.
Стек поднимается, если не запущен, и перезапускается только когда изменился .env (переменные читаются при создании контейнера). Принудительно: deno task dev:start --restart.
Webhook регистрируется только для нового адреса (с повторами, пока функция «прогревается»). Пропустить: --no-webhook.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.
