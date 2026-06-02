import { createServerFn } from "@tanstack/react-start";
import { getCurrentRates, findBestRates } from "./places";
import { RateResponse } from "./types";

// In-memory cache for demo purposes.
// In a real production Cloudflare environment, you might use KV or Durable Objects.
let cachedData: RateResponse | null = null;
let lastFetchTime = 0;

function getCacheDuration() {
  const now = new Date();
  // Suriname is UTC-3.
  // We'll use the server's time and adjust if needed, or just use local hours for simplicity.
  const hours = now.getHours();
  const day = now.getDay();

  // Business hours: Mon-Fri, 8:00 - 16:00
  const isBusinessHours = day >= 1 && day <= 5 && hours >= 8 && hours < 16;

  if (isBusinessHours) {
    return 15 * 60 * 1000; // 15 minutes
  } else {
    return 4 * 60 * 60 * 1000; // 4 hours
  }
}

export const getExchangeRates = createServerFn({ method: "GET" }).handler(
  async (): Promise<RateResponse> => {
    const now = Date.now();
    const cacheDuration = getCacheDuration();

    if (cachedData && now - lastFetchTime < cacheDuration) {
      return cachedData;
    }

    try {
      const rates = await getCurrentRates();
      const bestRates = findBestRates(rates);

      cachedData = {
        rates,
        bestRates,
        updatedAt: new Date().toISOString(),
      };
      lastFetchTime = now;

      return cachedData;
    } catch (error) {
      console.error("Failed to fetch exchange rates:", error);
      // Return stale data if available, otherwise throw
      if (cachedData) return cachedData;
      throw new Error("Failed to load exchange rates");
    }
  },
);
