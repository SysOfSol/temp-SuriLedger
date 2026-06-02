/**
 * crm.ts
 * CRM Light — Customer herkenning en WhatsApp-integratie.
 * Herkent @Naam in transactie-notities en linkt aan klanten.
 */

import type { Customer, Transaction } from "../types";

// ─── @Naam Parser ─────────────────────────────────────────────────────────────

/**
 * Extracts @mentions from a transaction note.
 * E.g. "Betaald door @Ramona voor project" → ["Ramona"]
 */
export function extractMentions(note: string): string[] {
  const matches = note.match(/@([\w\u00C0-\u024F]+)/g);
  if (!matches) return [];
  return matches.map((m) => m.slice(1)); // strip leading @
}

/**
 * Matches mention names to existing customers (case-insensitive, partial match).
 */
/**
 * Matches mention names to existing customers.
 * Uses exact match first, then falls back to case-insensitive partial match.
 */
export function resolveCustomers(mentions: string[], customers: Customer[]): Customer[] {
  return mentions
    .map((mention) => {
      const lowerMention = mention.toLowerCase();
      // 1. Exact match (strictest)
      const exact = customers.find((c) => c.name.toLowerCase() === lowerMention);
      if (exact) return exact;
      // 2. Partial match (fallback)
      return customers.find((c) => c.name.toLowerCase().includes(lowerMention));
    })
    .filter((c): c is Customer => c !== undefined);
}

/**
 * Given a transaction note, returns matched Customer objects.
 */
export function getCustomersFromNote(note: string, customers: Customer[]): Customer[] {
  const mentions = extractMentions(note);
  return resolveCustomers(mentions, customers);
}

// ─── WhatsApp Integratie ──────────────────────────────────────────────────────

export interface WhatsAppMessageData {
  customer: Customer;
  transaction: Transaction;
  srdAmount?: number; // pre-converted amount in SRD
}

/**
 * Genereert een gepersonaliseerd WhatsApp-bericht voor een transactie.
 * Formatteert het nummer correct voor wa.me deeplink.
 */
export function buildWhatsAppUrl(data: WhatsAppMessageData): string {
  const { customer, transaction, srdAmount } = data;

  if (!customer.whatsApp) return "";

  // Normalize phone: strip spaces, dashes, parentheses, keep + prefix
  const phone = customer.whatsApp.replace(/[\s\-().]/g, "");

  const amount = srdAmount ?? transaction.amount;
  const currency = srdAmount ? "SRD" : transaction.currency;
  const formattedAmount = new Intl.NumberFormat("nl-SR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

  const date = new Date(transaction.date).toLocaleDateString("nl-SR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const note = transaction.note ? ` — ${transaction.note}` : "";
  const typeLabel = transaction.type === "income" ? "ontvangen" : "betaald";

  const message = encodeURIComponent(
    `Beste ${customer.name},\n\n` +
      `Hierbij de bevestiging van de transactie van ${date}:\n` +
      `Bedrag: ${currency} ${formattedAmount}${note}\n\n` +
      `Met vriendelijke groet,\nSuriLedger`,
  );

  return `https://wa.me/${phone}?text=${message}`;
}

/**
 * Direct WhatsApp openen in de browser/app.
 */
export function openWhatsApp(data: WhatsAppMessageData): void {
  const url = buildWhatsAppUrl(data);
  if (url) window.open(url, "_blank", "noopener,noreferrer");
}

// ─── Customer Analytics ───────────────────────────────────────────────────────

export interface CustomerSummary {
  customer: Customer;
  totalRevenue: number; // SRD
  transactionCount: number;
  lastTransactionDate: string | null;
  averageTransactionValue: number;
}

/**
 * Berekent een klantoverzicht op basis van gelinkte transacties.
 */
export function buildCustomerSummary(
  customer: Customer,
  transactions: Transaction[],
  toSRD: (amount: number, currency: string) => number,
): CustomerSummary {
  const linked = transactions.filter((t) => t.customerId === customer.id);
  const incomeTransactions = linked.filter((t) => t.type === "income");

  const totalRevenue = incomeTransactions.reduce((sum, t) => sum + toSRD(t.amount, t.currency), 0);

  const sorted = linked.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return {
    customer,
    totalRevenue,
    transactionCount: linked.length,
    lastTransactionDate: sorted[0]?.date ?? null,
    averageTransactionValue: linked.length > 0 ? totalRevenue / linked.length : 0,
  };
}

// ─── Customer Insights ────────────────────────────────────────────────────────

export interface CustomerInsights {
  lastPaymentDate: string | null;
  topProductIds: string[];
}

/**
 * Berekent diepere inzichten voor een klant (laatste betaling + top producten).
 */
export function getCustomerInsights(
  customerId: string,
  transactions: Transaction[],
): CustomerInsights {
  const linked = transactions.filter((t) => t.customerId === customerId);
  const incomeTxs = linked.filter((t) => t.type === "income");

  const lastPayment = incomeTxs.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  )[0];

  // Bereken top 3 producten
  const productCounts: Record<string, number> = {};
  linked.forEach((t) => {
    if (t.productId) {
      productCounts[t.productId] = (productCounts[t.productId] || 0) + (t.quantity || 1);
    }
  });

  const topProductIds = Object.entries(productCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3)
    .map(([id]) => id);

  return {
    lastPaymentDate: lastPayment?.date ?? null,
    topProductIds,
  };
}
