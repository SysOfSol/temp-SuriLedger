import * as cheerio from "cheerio";
import axios from "axios";
import { ExchangeRate } from "../types";

// Unified fetcher for SuriLedger
async function fetchHtml(url: string, headers?: Record<string, string>) {
  const response = await axios.get(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      ...headers,
    },
    timeout: 10000,
  });
  return response.data;
}

export async function getFinabankExchangeRates(): Promise<ExchangeRate[]> {
  const url = "https://www.finabanknv.com/service-desk/koersen-rates/";
  try {
    const html = await fetchHtml(url);
    const $ = cheerio.load(html);
    const rates: ExchangeRate[] = [];
    const text = $("body").text();

    const usdMatch = text.match(/USD GIRAAL\s+([\d.,]+)\s+([\d.,]+)/);
    const eurMatch = text.match(/EUR GIRAAL\s+([\d.,]+)\s+([\d.,]+)/);

    if (usdMatch) {
      rates.push({
        currency: "USD",
        buy: parseFloat(usdMatch[1].replace(",", ".")).toFixed(2),
        sell: parseFloat(usdMatch[2].replace(",", ".")).toFixed(2),
      });
    }
    if (eurMatch) {
      rates.push({
        currency: "EUR",
        buy: parseFloat(eurMatch[1].replace(",", ".")).toFixed(2),
        sell: parseFloat(eurMatch[2].replace(",", ".")).toFixed(2),
      });
    }
    return rates;
  } catch (e) {
    console.error("Finabank error:", e);
    return [];
  }
}

export async function getDsbExchangeRates(): Promise<ExchangeRate[]> {
  const url = "https://service.dsbtools.com/exchange/rates";
  try {
    const data = await fetchHtml(url);
    const item = data?.valuta;
    if (!item) throw new Error("No DSB data");

    return [
      { currency: "USD", buy: item.USD.buy, sell: item.USD.sell },
      { currency: "EUR", buy: item.EUR.buy, sell: item.EUR.sell },
    ];
  } catch (e) {
    console.error("DSB error:", e);
    return [];
  }
}

export async function getCBVSExchangeRates(): Promise<ExchangeRate[]> {
  const url = "https://www.cbvs.sr";
  try {
    const html = await fetchHtml(url);
    const $ = cheerio.load(html);
    const rates: ExchangeRate[] = [];

    $(".exchange-table")
      .first()
      .find("tr")
      .each((_, row) => {
        const cells = $(row)
          .find("td")
          .map((_, td) => $(td).text().trim())
          .get();
        if (cells.length >= 3 && (cells[0] === "USD" || cells[0] === "EUR")) {
          rates.push({
            currency: cells[0],
            buy: parseFloat(cells[1].replace(",", ".")).toFixed(2),
            sell: parseFloat(cells[2].replace(",", ".")).toFixed(2),
          });
        }
      });
    return rates;
  } catch (e) {
    console.error("CBVS error:", e);
    return [];
  }
}

export async function getCMEExchangeRates(): Promise<ExchangeRate[]> {
  const url = "https://www.cme.sr/Home/GetTodaysExchangeRates/";
  try {
    const response = await axios.post(
      url,
      {},
      {
        headers: {
          "X-Requested-With": "XMLHttpRequest",
          Referer: "https://www.cme.sr/",
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
      },
    );
    const item = response.data?.[0];
    if (!item) throw new Error("No CME data");

    return [
      {
        currency: "USD",
        buy: item.BuyUsdExchangeRate.toFixed(2),
        sell: item.SaleUsdExchangeRate.toFixed(2),
      },
      {
        currency: "EUR",
        buy: item.BuyEuroExchangeRate.toFixed(2),
        sell: item.SaleEuroExchangeRate.toFixed(2),
      },
    ];
  } catch (e) {
    console.error("CME error:", e);
    return [];
  }
}

export async function getHakrinbankExchangeRates(): Promise<ExchangeRate[]> {
  const url = "https://www.hakrinbank.com/en/private/foreign-exchange/";
  try {
    const html = await fetchHtml(url);
    const $ = cheerio.load(html);
    let usdBuy = "",
      usdSell = "",
      eurBuy = "",
      eurSell = "";

    $("table").each((_, table) => {
      const headers = $(table)
        .find("thead tr th")
        .map((_, th) => $(th).text().trim().toLowerCase())
        .get();
      if (
        headers.includes("foreign exchange") &&
        headers.includes("purchase") &&
        headers.includes("sale")
      ) {
        $(table)
          .find("tbody tr")
          .each((_, row) => {
            const cells = $(row)
              .find("td")
              .map((_, td) => $(td).text().trim())
              .get();
            const currency = cells[0]?.toUpperCase();
            if (currency === "USD") {
              usdBuy = parseFloat(cells[1]).toFixed(2);
              usdSell = parseFloat(cells[2]).toFixed(2);
            } else if (currency === "EURO" || currency === "EUR") {
              eurBuy = parseFloat(cells[1]).toFixed(2);
              eurSell = parseFloat(cells[2]).toFixed(2);
            }
          });
      }
    });
    return [
      { currency: "USD", buy: usdBuy, sell: usdSell },
      { currency: "EUR", buy: eurBuy, sell: eurSell },
    ];
  } catch (e) {
    console.error("Hakrinbank error:", e);
    return [];
  }
}

export async function getRepublicBankExchangeRates(): Promise<ExchangeRate[]> {
  const url = "https://www.republicbanksr.com";
  try {
    const html = await fetchHtml(url);
    const $ = cheerio.load(html);
    let usdBuy = "",
      usdSell = "",
      eurBuy = "",
      eurSell = "";

    $("table").each((_, table) => {
      const headers = $(table)
        .find("thead tr th")
        .map((_, th) => $(th).text().trim().toLowerCase())
        .get();
      if (headers.includes("abbr.") && headers.includes("buy (cash)") && headers.includes("sell")) {
        $(table)
          .find("tbody tr")
          .each((_, row) => {
            const cells = $(row)
              .find("td")
              .map((_, td) => $(td).text().trim())
              .get();
            const currency = cells[0]?.toUpperCase();
            if (currency === "USD") {
              usdBuy = parseFloat(cells[1]).toFixed(2);
              usdSell = parseFloat(cells[3]).toFixed(2);
            } else if (currency === "EURO" || currency === "EUR") {
              eurBuy = parseFloat(cells[1]).toFixed(2);
              eurSell = parseFloat(cells[3]).toFixed(2);
            }
          });
      }
    });
    return [
      { currency: "USD", buy: usdBuy, sell: usdSell },
      { currency: "EUR", buy: eurBuy, sell: eurSell },
    ];
  } catch (e) {
    console.error("Republic Bank error:", e);
    return [];
  }
}
