import { useLedger } from "./store";

const dict = {
  nl: {
    "app.name": "SuriLedger",
    "nav.dashboard": "Dashboard",
    "nav.transactions": "Transacties",
    "nav.receipts": "Kwitanties",
    "nav.assistant": "AI Gids",
    "nav.reports": "Rapporten",
    "nav.accounts": "Rekeningen",
    "nav.settings": "Instellingen",
    "dash.totalBalance": "Totaal saldo",
    "dash.netRemaining": "Netto over (maand)",
    "dash.cash": "Contant",
    "dash.digital": "Digitaal",
    "dash.income": "Inkomsten",
    "dash.expenses": "Uitgaven",
    "dash.recent": "Recente activiteit",
    "dash.viewAll": "Alles bekijken",
    "dash.guide": "AI Gids",
    "dash.smartBalance": "Smart Balance",
    "dash.balanced": "In balans",
    "dash.unbalanced": "Onbalans gedetecteerd",
    "dash.fxSlider": "USD ↔ SRD",
    "tx.new": "Nieuwe transactie",
    "tx.income": "Inkomst",
    "tx.expense": "Uitgave",
    "tx.transfer": "Overboeking",
    "tx.amount": "Bedrag",
    "tx.date": "Datum",
    "tx.category": "Categorie",
    "tx.account": "Rekening",
    "tx.toAccount": "Naar rekening",
    "tx.note": "Notitie",
    "tx.vat": "BTW",
    "tx.save": "Opslaan",
    "tx.cancel": "Annuleren",
    "tx.empty": "Nog geen transacties",
    "filter.all": "Alles",
    "settings.tier": "Tier",
    "settings.language": "Taal",
    "settings.fx": "Wisselkoers",
    "settings.usd": "1 USD =",
    "settings.eur": "1 EUR =",
    "settings.lastUpdated": "Laatst bijgewerkt",
    "settings.refreshRates": "Koersen nu bijwerken",
    "settings.backup": "Backup",
    "settings.export": "Exporteer JSON",
    "settings.import": "Importeer JSON",
    "settings.reset": "Reset alles",
    "tier.free": "Free",
    "tier.plus": "Plus",
    "tier.pro": "Pro",
    "tier.corporate": "Corporate",
    "accounts.add": "Rekening toevoegen",
    "accounts.balance": "Saldo",
    "receipts.upload": "Upload kwitantie",
    "receipts.scan": "Scan & extract",
    "receipts.empty": "Geen kwitanties",
    "receipts.confirm": "Bevestig en boek",
    "ai.placeholder": "Vraag iets over je financiën...",
    "ai.send": "Stuur",
    "reports.month": "Deze maand",
    "reports.vat": "BTW overzicht",
    "reports.export": "Exporteer CSV",
    "onboarding.welcome": "Welkom bij SuriLedger",
    "onboarding.step1": "Kies je plan",
    "onboarding.step2": "Jouw Inkomen",
    "onboarding.step3": "Verdeel je geld",
    "onboarding.step4": "Bijna klaar!",
    "onboarding.finish": "Starten",
  },
  en: {
    "app.name": "SuriLedger",
    "nav.home": "Home",
    "nav.transactions": "Transactions",
    "nav.receipts": "Receipts",
    "nav.assistant": "AI Guide",
    "nav.reports": "Reports",
    "nav.accounts": "Accounts",
    "nav.settings": "Settings",
    "dash.totalBalance": "Total balance",
    "dash.netRemaining": "Net remaining (month)",
    "dash.cash": "Cash",
    "dash.digital": "Digital",
    "dash.income": "Income",
    "dash.expenses": "Expenses",
    "dash.recent": "Recent activity",
    "dash.viewAll": "View all",
    "dash.guide": "AI Guide",
    "dash.smartBalance": "Smart Balance",
    "dash.balanced": "Balanced",
    "dash.unbalanced": "Imbalance detected",
    "dash.fxSlider": "USD ↔ SRD",
    "tx.new": "New transaction",
    "tx.income": "Income",
    "tx.expense": "Expense",
    "tx.transfer": "Transfer",
    "tx.amount": "Amount",
    "tx.date": "Date",
    "tx.category": "Category",
    "tx.account": "Account",
    "tx.toAccount": "To account",
    "tx.note": "Note",
    "tx.vat": "VAT",
    "tx.save": "Save",
    "tx.cancel": "Cancel",
    "tx.empty": "No transactions yet",
    "filter.all": "All",
    "settings.tier": "Tier",
    "settings.language": "Language",
    "settings.fx": "Exchange rate",
    "settings.usd": "1 USD =",
    "settings.eur": "1 EUR =",
    "settings.lastUpdated": "Last updated",
    "settings.refreshRates": "Update rates now",
    "settings.backup": "Backup",
    "settings.export": "Export JSON",
    "settings.import": "Import JSON",
    "settings.reset": "Reset all",
    "tier.free": "Free",
    "tier.plus": "Plus",
    "tier.pro": "Pro",
    "tier.corporate": "Corporate",
    "accounts.add": "Add account",
    "accounts.balance": "Balance",
    "receipts.upload": "Upload receipt",
    "receipts.scan": "Scan & extract",
    "receipts.empty": "No receipts",
    "receipts.confirm": "Confirm and post",
    "ai.placeholder": "Ask about your finances...",
    "ai.send": "Send",
    "reports.month": "This month",
    "reports.vat": "VAT overview",
    "reports.export": "Export CSV",
    "onboarding.welcome": "Welcome to SuriLedger",
    "onboarding.step1": "Choose your plan",
    "onboarding.step2": "Your Income",
    "onboarding.step3": "Split your balance",
    "onboarding.step4": "Almost ready!",
    "onboarding.finish": "Start",
  },
} as const;

export type TKey = keyof (typeof dict)["nl"];

export function useT() {
  const locale = useLedger((s) => s.settings.locale);
  return (key: TKey) => (dict[locale] as Record<string, string>)[key] ?? key;
}

export function fmtMoney(amount: number, currency: string = "SRD") {
  const sign = amount < 0 ? "-" : "";
  const abs = Math.abs(amount);
  const num = abs.toLocaleString("nl-SR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${sign}${currency} ${num}`;
}

export function toSRD(
  amount: number,
  currency: string,
  s: {
    usdRate: number;
    eurRate: number;
    parallelRateMode?: boolean;
    manualParallelRate?: number;
    customRateOffsetPercentage?: number;
  },
  historicalRate?: number,
): number {
  if (currency === "SRD") return amount;
  if (historicalRate) return amount * historicalRate;
  let rate = currency === "USD" ? s.usdRate : s.eurRate;
  if (s.parallelRateMode && s.manualParallelRate !== undefined && s.manualParallelRate > 0) {
    rate = s.manualParallelRate;
  } else if (s.customRateOffsetPercentage !== undefined && s.customRateOffsetPercentage !== 0) {
    rate = rate * (1 + s.customRateOffsetPercentage / 100);
  }
  return amount * rate;
}
