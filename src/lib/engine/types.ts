export type BankName =
  | "Finabank"
  | "Central Bank"
  | "Central Money Exchange"
  | "Hakrinbank"
  | "De Surinaamsche Bank (DSB)"
  | "Republic Bank";

export type Currency = "USD" | "EUR";

export type BankInfo = {
  name: BankName;
  logo: string;
  link: string;
};

export type BankRates = BankInfo & {
  rates: ExchangeRate[];
};

export interface ExchangeRate {
  currency: Currency;
  buy: string;
  sell: string;
}

export interface BestRates {
  bestBuyUSD: string;
  bestSellUSD: string;
  bestBuyEUR: string;
  bestSellEUR: string;
}

export interface RateResponse {
  rates: BankRates[];
  bestRates: BestRates;
  updatedAt: string;
}
