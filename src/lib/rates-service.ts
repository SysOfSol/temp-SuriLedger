import { createServerFn } from "@tanstack/react-start";
import * as cheerio from "cheerio";
import axios from "axios";

async function fetchHtml(url: string) {
  const response = await axios.get(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
    timeout: 10000,
  });
  return response.data;
}

export const getLatestRates = createServerFn({ method: "GET" }).handler(async () => {
  try {
    let cbvs: { usd: number; eur: number } | null = null;
    let dsb: { usd: number; eur: number } | null = null;

    // Try CBVS
    try {
      const html = await fetchHtml("https://www.cbvs.sr");
      const $ = cheerio.load(html);
      let usd: number | null = null;
      let eur: number | null = null;

      $(".exchange-table")
        .first()
        .find("tr")
        .each((_, row) => {
          const cells = $(row)
            .find("td")
            .map((_, td) => $(td).text().trim())
            .get();
          if (cells.length >= 3) {
            const currency = cells[0].toUpperCase();
            const sell = parseFloat(cells[2].replace(",", "."));
            if (currency === "USD") usd = sell;
            if (currency === "EUR") eur = sell;
          }
        });
      if (usd && eur) cbvs = { usd, eur };
    } catch (e) {
      console.warn("CBVS fetch failed", e);
    }

    // Try DSB API
    try {
      const dsbRes = await fetch("https://admin.dsb.sr/api/custom/exchange/rates", {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(6000),
      });

      if (dsbRes.ok) {
        const data = await dsbRes.json();
        let usdSell: number | null = null;
        let eurSell: number | null = null;

        for (const key in data) {
          const item = data[key];
          if (item && item.exchange_rates) {
            const currencyStr = String(item.exchange_rates).toUpperCase();
            if (currencyStr.includes("USD") && item.sell) {
              usdSell = parseFloat(String(item.sell).replace(",", "."));
            }
            if (currencyStr.includes("EUR") && item.sell) {
              eurSell = parseFloat(String(item.sell).replace(",", "."));
            }
          }
        }
        if (usdSell && eurSell) dsb = { usd: usdSell, eur: eurSell };
      }
    } catch (e) {
      console.warn("DSB API fetch failed", e);
    }

    if (!cbvs && !dsb) {
      return { success: false, error: "Failed to fetch rates from authorized sources" };
    }

    // Prioritization for the 'effective' rate returned by default
    const effectiveRates = cbvs || dsb!;
    const source = cbvs ? "CBVS" : "DSB (Fallback)";

    return {
      success: true,
      source,
      rates: effectiveRates,
      allRates: { cbvs, dsb },
      updated: new Date().toISOString(),
    };
  } catch (error) {
    console.error("Rates fetch error:", error);
    return { success: false, error: String(error) };
  }
});
