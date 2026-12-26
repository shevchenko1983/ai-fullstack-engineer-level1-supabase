import { config } from "../config.ts";

type TelegramApiResult = {
  ok?: boolean;
  result?: unknown;
};

type TelegramPayload = Record<string, unknown>;

export const telegramApiClient = {
  async request(method: string, payload: TelegramPayload): Promise<TelegramApiResult> {
    const response = await fetch(
      `https://api.telegram.org/bot${config.TELEGRAM_BOT_TOKEN}/${method}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    if (!response.ok) throw new Error(`Telegram API returned HTTP ${response.status}`);

    const result = await response.json() as TelegramApiResult;
    if (!result.ok) throw new Error("Telegram API rejected the request");
    return result;
  },

  async sendMessage(chatId: number, text: string): Promise<TelegramApiResult> {
    return this.request("sendMessage", { chat_id: chatId, text });
  },

  async sendPhoto(chatId: number, photoUrl: string): Promise<TelegramApiResult> {
    return this.request("sendPhoto", { chat_id: chatId, photo: photoUrl });
  },

  async setWebhook(webhookUrl: string): Promise<TelegramApiResult> {
    let url: URL;
    try {
      url = new URL(webhookUrl);
    } catch {
      throw new Error("Webhook URL must be a valid HTTPS URL");
    }
    if (url.protocol !== "https:") throw new Error("Webhook URL must use HTTPS");
    if (!url.pathname.endsWith("/functions/v1/telegram-webhook")) {
      throw new Error("Webhook URL must end in /functions/v1/telegram-webhook");
    }
    url.search = "";
    url.hash = "";

    return this.request("setWebhook", {
      url: url.toString(),
      secret_token: config.TELEGRAM_WEBHOOK_SECRET,
      allowed_updates: ["message"],
    });
  },
};
