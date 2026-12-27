export type WeatherSummary = {
  city: string;
  country?: string;
  temperature: number;
  feelsLike: number;
  weatherCode: number;
  windSpeed: number;
};

export type BotOutcome =
  | { type: "start" }
  | { type: "commands" }
  | { type: "convert.invalid-arguments" }
  | {
      type: "convert.result";
      amountText: string;
      amount: number;
      baseCurrency: string;
      quoteCurrency: string;
      rate: number;
    }
  | { type: "convert.currency-not-found" }
  | { type: "convert.service-unavailable" }
  | { type: "weather.invalid-arguments" }
  | { type: "weather.not-found" }
  | { type: "weather.current"; weather: WeatherSummary }
  | { type: "weather.service-unavailable" }
  | { type: "joke.invalid-arguments" }
  | { type: "joke.category-not-found"; category: string }
  | { type: "joke.service-unavailable" }
  | { type: "joke.single"; joke: string }
  | { type: "joke.twopart"; setup: string; delivery: string }
  | { type: "dog.service-unavailable" }
  | { type: "dog.photo"; photoUrl: string };

export type TelegramResponse =
  | { method: "sendMessage"; text: string; fallbackText?: string }
  | { method: "sendPhoto"; photo: string; fallbackText?: string };

export type TelegramMessage = {
  chat?: { id?: number };
  text?: string;
};

export type TelegramUpdate = {
  update_id?: number;
  message?: TelegramMessage;
};
