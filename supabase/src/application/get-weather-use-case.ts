import { weatherApiClient } from "../adapters/weather-api-client.ts";
import type { BotOutcome } from "../types.ts";

export const getWeatherUseCase = {
  async execute(cityInput = ""): Promise<BotOutcome> {
    const city = cityInput.trim();
    if (!city || city.length > 100)
      return { type: "weather.invalid-arguments" };

    try {
      const weather = await weatherApiClient.getCurrentWeather(city);
      return weather
        ? { type: "weather.current", weather }
        : { type: "weather.not-found" };
    } catch {
      return { type: "weather.service-unavailable" };
    }
  },
};
