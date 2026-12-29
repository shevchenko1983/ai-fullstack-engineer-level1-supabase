# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env` and `functions/.env.local`.

Commands flow to run the local Supabase stack and bot development:

The same user-facing Deno task names work on Windows and Linux. `dev:start` and `dev:tunnel:stop` automatically choose the matching internal task definitions from `deno.windows.json` or `deno.linux.json`; `deno task` in the project root lists only the user-facing tasks.
deno task dev:up - Starts the Supabase local development environment, including Postgres, the API, and the Studio dashboard.

deno task dev:down - Stops the local Supabase stack and the background tunnel.

deno task dev:tunnel - Starts a tunnel to your local Supabase instance, allowing you to access it from the internet.

deno task dev:tunnel:stop - Stops the background tunnel to `127.0.0.1:54321` on Windows or Linux.

deno task dev:webhook - Calls the local `set-webhook` Edge Function to register the bot's webhook URL with Telegram.

OR:
deno task dev:start - Starts the Supabase local development environment without rebuilding the Docker images.
Туннель. Если процесс уже запущен - берётся его адрес. Иначе туннель стартует в фоне и живёт после закрытия терминала.
PUBLIC_URL в supabase/functions/.env приводится к адресу туннеля.
Стек поднимается, если не запущен, и перезапускается только когда изменился supabase/functions/.env (переменные читаются при создании контейнера). Принудительно: deno task dev:start --restart.
Webhook регистрируется только для нового адреса (с повторами, пока функция «прогревается»). Пропустить: --no-webhook.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.
