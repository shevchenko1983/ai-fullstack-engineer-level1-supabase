import "jsr:@supabase/functions-js@2.121.0/edge-runtime.d.ts";
import { withSupabase } from "jsr:@supabase/server@1.10.0";
import { config, validateConfig } from "../../src/config.ts";
import { telegramApiClient } from "../../src/adapters/telegram-api-client.ts";

validateConfig(config);

export default {
  fetch: withSupabase(
    {
      auth: "none",
    },
    async () => {
      const webhookUrl = `${config.PUBLIC_URL}/functions/v1/telegram-webhook`;
      const result = await telegramApiClient.setWebhook(webhookUrl);
      console.log("setWebhook:", webhookUrl, result);

      return Response.json({ webhookUrl, result });
    },
  ),
};
