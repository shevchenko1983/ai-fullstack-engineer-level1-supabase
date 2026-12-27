import type { BotOutcome } from "../types.ts";

export const startUseCase = {
  async execute(): Promise<BotOutcome> {
    return { type: "start" };
  },
};
