import { BankInfo, BankName, BankRates, BestRates, ExchangeRate } from "../types";
import {
  getCBVSExchangeRates,
  getCMEExchangeRates,
  getDsbExchangeRates,
  getFinabankExchangeRates,
  getHakrinbankExchangeRates,
  getRepublicBankExchangeRates,
} from "./providers";

const retrieveRates = async (bank_name: BankName): Promise<ExchangeRate[]> => {
  switch (bank_name) {
    case "Finabank":
      return await getFinabankExchangeRates();
    case "Central Bank":
      return await getCBVSExchangeRates();
    case "Central Money Exchange":
      return await getCMEExchangeRates();
    case "Hakrinbank":
      return await getHakrinbankExchangeRates();
    case "De Surinaamsche Bank (DSB)":
      return await getDsbExchangeRates();
    case "Republic Bank":
      return await getRepublicBankExchangeRates();
    default:
      return [];
  }
};

export const getCurrentRates = async (): Promise<BankRates[]> => {
  const bankInfos: BankInfo[] = [
    {
      name: "Finabank",
      logo: "/logos/finabank.jpg",
      link: "https://finabanknv.com/service-desk/koersen-rates/",
    },
    {
      name: "Central Bank",
      logo: "/logos/central-bank.jpg",
      link: "https://www.cbvs.sr",
    },
    {
      name: "Central Money Exchange",
      logo: "/logos/central-exchange.png",
      link: "https://www.cme.sr",
    },
    {
      name: "Hakrinbank",
      logo: "/logos/hakrinbank.jpg",
      link: "https://www.hakrinbank.com",
    },
    {
      name: "De Surinaamsche Bank (DSB)",
      logo: "/logos/dsb.png",
      link: "https://www.dsb.sr",
    },
    {
      name: "Republic Bank",
      logo: "/logos/republic-bank.jpg",
      link: "https://www.republicbanksr.com",
    },
  ];

  const bankRates: BankRates[] = [];
  for (const bankInfo of bankInfos) {
    try {
      const rates = await retrieveRates(bankInfo.name);
      if (rates.length > 0) {
        bankRates.push({ ...bankInfo, rates });
      }
    } catch (e) {
      console.error(`Error fetching rates for ${bankInfo.name}:`, e);
    }
  }

  return bankRates;
};

export function findBestRates(allRates: BankRates[]): BestRates {
  let bestBuyUSD = 0;
  let bestSellUSD = Infinity;
  let bestBuyEUR = 0;
  let bestSellEUR = Infinity;

  allRates.forEach(({ rates }) => {
    rates.forEach((rate) => {
      const buy = parseFloat(rate.buy);
      const sell = parseFloat(rate.sell);

      if (isNaN(buy) || isNaN(sell)) return;

      if (rate.currency === "USD") {
        if (buy > 0 && buy > bestBuyUSD) bestBuyUSD = buy;
        if (sell > 0 && sell < bestSellUSD) bestSellUSD = sell;
      } else if (rate.currency === "EUR") {
        if (buy > 0 && buy > bestBuyEUR) bestBuyEUR = buy;
        if (sell > 0 && sell < bestSellEUR) bestSellEUR = sell;
      }
    });
  });

  return {
    bestBuyUSD: bestBuyUSD.toFixed(2),
    bestSellUSD: bestSellUSD === Infinity ? "0.00" : bestSellUSD.toFixed(2),
    bestBuyEUR: bestBuyEUR.toFixed(2),
    bestSellEUR: bestSellEUR === Infinity ? "0.00" : bestSellEUR.toFixed(2),
  };
}
