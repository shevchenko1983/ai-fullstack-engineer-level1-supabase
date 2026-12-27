export const frankfurterApiClient = {
  async getRate(baseCurrency: string, quoteCurrency: string): Promise<number> {
    const query = new URLSearchParams({ base: baseCurrency, symbols: quoteCurrency });
    const response = await fetch(`https://api.frankfurter.dev/v1/latest?${query}`, {
      signal: AbortSignal.timeout(10_000),
    });

    if (response.status === 404) throw new Error("CURRENCY_NOT_FOUND");
    if (!response.ok) throw new Error("CURRENCY_API_UNAVAILABLE");

    const result: unknown = await response.json();
    const rate = (result as { rates?: Record<string, unknown> })?.rates?.[quoteCurrency];
    if (typeof rate !== "number" || !Number.isFinite(rate)) {
      throw new Error("CURRENCY_NOT_FOUND");
    }

    return rate;
  },
};
