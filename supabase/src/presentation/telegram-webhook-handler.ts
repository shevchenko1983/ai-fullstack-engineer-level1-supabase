import { convertCurrencyUseCase } from "../application/convert-currency-use-case.ts";
import { getDogUseCase } from "../application/get-dog-use-case.ts";
import { getJokeUseCase } from "../application/get-joke-use-case.ts";
import { getWeatherUseCase } from "../application/get-weather-use-case.ts";
import { showCommandsUseCase } from "../application/show-commands-use-case.ts";
import { startUseCase } from "../application/start-use-case.ts";
import { telegramApiClient } from "../adapters/telegram-api-client.ts";
import type { BotOutcome, TelegramResponse } from "../types.ts";
import { telegramResponsePresenter } from "./telegram-response-presenter.ts";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const sendTelegramResponse = async (chatId: number, outcome: BotOutcome): Promise<void> => {
  const response: TelegramResponse = telegramResponsePresenter.present(outcome);

  if (response.method === "sendPhoto") {
    try {
      await telegramApiClient.sendPhoto(chatId, response.photo);
    } catch (error) {
      if (!response.fallbackText) throw error;
      await telegramApiClient.sendMessage(chatId, response.fallbackText);
    }
    return;
  }

  try {
    await telegramApiClient.sendMessage(chatId, response.text);
  } catch (error) {
    if (!response.fallbackText) throw error;
    await telegramApiClient.sendMessage(chatId, response.fallbackText);
  }
};

export const handleTelegramUpdate = async (update: unknown): Promise<void> => {
  const message = isRecord(update) && isRecord(update.message) ? update.message : undefined;
  const chat = message && isRecord(message.chat) ? message.chat : undefined;
  const chatId = chat?.id;
  const rawText = message?.text;
  const text = typeof rawText === "string" ? rawText.trim() : undefined;

  if (typeof chatId !== "number" || !chatId || !text) return;

  const [, command = "", argumentsText = ""] =
    text.match(/^\/([a-z]+)(?:@[a-z0-9_]+)?(?:\s+([\s\S]*))?$/i) ?? [];

  let outcome: BotOutcome;
  if (!text.startsWith("/")) {
    outcome = await showCommandsUseCase.execute();
  } else if (command.toLowerCase() === "start") {
    outcome = await startUseCase.execute();
  } else if (command.toLowerCase() === "convert") {
    outcome = await convertCurrencyUseCase.execute(argumentsText);
  } else if (command.toLowerCase() === "weather") {
    outcome = await getWeatherUseCase.execute(argumentsText);
  } else if (command.toLowerCase() === "joke") {
    outcome = await getJokeUseCase.execute(argumentsText);
  } else if (command.toLowerCase() === "dog") {
    outcome = await getDogUseCase.execute();
  } else {
    outcome = await showCommandsUseCase.execute();
  }

  await sendTelegramResponse(chatId, outcome);
};

