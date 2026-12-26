import type { WeatherSummary } from "../types.ts";

type LocationResponse = {
  results?: Array<{
    name?: string;
    country?: string;
    latitude?: number;
    longitude?: number;
  }>;
};

type ForecastResponse = {
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    weather_code?: number;
    wind_speed_10m?: number;
  };
};

export const weatherApiClient = {
  async getCurrentWeather(city: string): Promise<WeatherSummary | null> {
    const search = new URLSearchParams({
      name: city,
      count: "1",
      language: "en",
      format: "json",
    });
    const searchResponse = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?${search}`,
      { signal: AbortSignal.timeout(10_000) },
    );
    if (!searchResponse.ok) throw new Error("WEATHER_API_UNAVAILABLE");

    const searchResult = await searchResponse.json() as LocationResponse;
    const location = searchResult.results?.[0];
    if (!location) return null;
    if (typeof location.latitude !== "number" || typeof location.longitude !== "number") {
      throw new Error("WEATHER_API_UNAVAILABLE");
    }

    const forecast = new URLSearchParams({
      latitude: String(location.latitude),
      longitude: String(location.longitude),
      current: "temperature_2m,apparent_temperature,weather_code,wind_speed_10m",
      timezone: "auto",
    });
    const weatherResponse = await fetch(
      `https://api.open-meteo.com/v1/forecast?${forecast}`,
      { signal: AbortSignal.timeout(10_000) },
    );
    if (!weatherResponse.ok) throw new Error("WEATHER_API_UNAVAILABLE");

    const weatherResult = await weatherResponse.json() as ForecastResponse;
    const current = weatherResult.current;
    if (
      !current || typeof current.temperature_2m !== "number" ||
      typeof current.apparent_temperature !== "number" ||
      typeof current.weather_code !== "number" ||
      typeof current.wind_speed_10m !== "number"
    ) {
      throw new Error("WEATHER_API_UNAVAILABLE");
    }

    return {
      city: location.name ?? city,
      country: location.country,
      temperature: current.temperature_2m,
      feelsLike: current.apparent_temperature,
      weatherCode: current.weather_code,
      windSpeed: current.wind_speed_10m,
    };
  },
};
