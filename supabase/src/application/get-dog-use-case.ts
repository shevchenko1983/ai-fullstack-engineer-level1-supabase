import { dogApiClient } from "../adapters/dog-api-client.ts";
import type { BotOutcome } from "../types.ts";

export const getDogUseCase = {
  async execute(): Promise<BotOutcome> {
    try {
      return { type: "dog.photo", photoUrl: await dogApiClient.getRandomImageUrl() };
    } catch {
      return { type: "dog.service-unavailable" };
    }
  },
};
