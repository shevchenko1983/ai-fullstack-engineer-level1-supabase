import "jsr:@supabase/functions-js@2.121.0/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@1.10.0";
import { config, validateConfig } from "../../src/config.ts";
import { handleTelegramUpdate } from "../../src/presentation/telegram-webhook-handler.ts";

validateConfig(config);

export default {
  fetch: withSupabase(
    { auth: "none" },
    async (request: Request): Promise<Response> => {
      const expectedSecret = config.TELEGRAM_WEBHOOK_SECRET;
      const receivedSecret = request.headers.get(
        "x-telegram-bot-api-secret-token",
      );
      if (!expectedSecret || receivedSecret !== expectedSecret) {
        return new Response("Unauthorized", { status: 401 });
      }

      let update: unknown;
      try {
        update = await request.json();
      } catch {
        return new Response("Invalid Telegram update", { status: 400 });
      }

      try {
        await handleTelegramUpdate(update);
        return Response.json({ ok: true });
      } catch {
        console.error("Telegram update could not be processed or replied to.");
        return new Response("Temporary processing error", { status: 502 });
      }
    },
  ),
};
