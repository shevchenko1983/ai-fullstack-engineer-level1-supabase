import type { BotOutcome } from "../types.ts";

export const showCommandsUseCase = {
  async execute(): Promise<BotOutcome> {
    return { type: "commands" };
  },
};
