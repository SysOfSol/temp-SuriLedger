/**
 * tax-engine.ts
 * Suriname Fiscale Motor — gebaseerd op:
 *  - Wet BTW (S.B. 2023 no. 126)
 *  - Inkomstenbelasting 2024 wetgeving
 */

import type { VatRate, CategoryKey } from "../types";

// ─── BTW Tarieven ─────────────────────────────────────────────────────────────

/** Mapping van categorie naar het geldende BTW-tarief (Suriname 2024) */
const CATEGORY_VAT_MAP: Partial<Record<CategoryKey, VatRate>> = {
  // Verlaagd tarief 5% — Bijlage 4 (water, elektriciteit, kookgas)
  ebs: 5,
  gas_ogane: 5,
  fuel: 5,
  ice_water: 5,

  // Vrijgesteld 0% — Bijlage 2 (basisgoederen, medisch, onderwijs)
  health: 0,
  groceries: 0,

  // Export / Remittances — Nul-tarief
  remittance_income: 0,

  // Luxe goederen — 25%
  // (geen vaste categorie; handmatig instellen via vatRate field)

  // Standaard 10% voor alles overig
};

/**
 * Geeft het standaard BTW-tarief terug voor een categorie.
 * Standaard: 10% als geen specifieke regel geldt.
 */
export function getDefaultVatRate(category: CategoryKey): VatRate {
  if (category in CATEGORY_VAT_MAP) {
    return CATEGORY_VAT_MAP[category as keyof typeof CATEGORY_VAT_MAP]!;
  }
  return 10;
}

/**
 * Berekent het BTW-bedrag op basis van een bedrag en tarief.
 * @param amount - Bedrag inclusief of exclusief BTW
 * @param vatRate - BTW-percentage (0, 5, 10, 25)
 * @param inclusive - true = bedrag is inclusief BTW; false = exclusief
 */
export function calculateVat(
  amount: number,
  vatRate: VatRate,
  inclusive = true,
): { vatAmount: number; baseAmount: number; totalAmount: number } {
  if (vatRate === 0) {
    return { vatAmount: 0, baseAmount: amount, totalAmount: amount };
  }
  if (inclusive) {
    const baseAmount = amount / (1 + vatRate / 100);
    const vatAmount = amount - baseAmount;
    return { vatAmount, baseAmount, totalAmount: amount };
  } else {
    const vatAmount = amount * (vatRate / 100);
    return { vatAmount, baseAmount: amount, totalAmount: amount + vatAmount };
  }
}

// ─── Inkomstenbelasting Schijven (2024) ──────────────────────────────────────

/** Jaarlijkse belastingvrije som (SRD 9.000 p/m) */
export const TAX_FREE_ANNUAL = 108_000;

/** Maandelijkse belastingkorting (directe mindering op te betalen IB) */
export const TAX_CREDIT_MONTHLY = 400;

/** Vaste beroepskostenaftrek voor zelfstandigen per jaar */
export const PROFESSIONAL_DEDUCTION = 4_800;

interface TaxBracket {
  from: number;
  to: number;
  rate: number; // percentage
}

/** Schijven op jaarbasis, boven de belastingvrije som */
export const INCOME_TAX_BRACKETS: TaxBracket[] = [
  { from: 0, to: 42_000, rate: 8 },
  { from: 42_001, to: 84_000, rate: 18 },
  { from: 84_001, to: 126_000, rate: 28 },
  { from: 126_001, to: Infinity, rate: 38 },
];

export interface IncomeTaxResult {
  grossAnnual: number;
  taxableIncome: number;
  bracketBreakdown: { bracket: string; amount: number; tax: number; rate: number }[];
  rawTax: number;
  annualCredit: number;
  netTax: number;
  monthlyTax: number;
  effectiveRate: number; // %
}

/**
 * Berekent de jaarlijkse inkomstenbelasting voor een zelfstandige (IB 2024).
 * @param grossAnnual - Bruto jaarinkomen in SRD
 * @param isSelfEmployed - Vaste beroepskostenaftrek toepassen
 */
export function calculateIncomeTax(grossAnnual: number, isSelfEmployed = true): IncomeTaxResult {
  const deduction = isSelfEmployed ? PROFESSIONAL_DEDUCTION : 0;
  const taxableIncome = Math.max(0, grossAnnual - TAX_FREE_ANNUAL - deduction);
  const annualCredit = TAX_CREDIT_MONTHLY * 12;

  let remaining = taxableIncome;
  let rawTax = 0;
  const bracketBreakdown: IncomeTaxResult["bracketBreakdown"] = [];

  for (const bracket of INCOME_TAX_BRACKETS) {
    if (remaining <= 0) break;
    const bracketSize = bracket.to === Infinity ? remaining : bracket.to - bracket.from + 1;
    const taxable = Math.min(remaining, bracketSize);
    const tax = taxable * (bracket.rate / 100);
    rawTax += tax;
    bracketBreakdown.push({
      bracket: `SRD ${bracket.from.toLocaleString()} – ${bracket.to === Infinity ? "∞" : bracket.to.toLocaleString()}`,
      amount: taxable,
      tax,
      rate: bracket.rate,
    });
    remaining -= taxable;
  }

  const netTax = Math.max(0, rawTax - annualCredit);
  const monthlyTax = netTax / 12;
  const effectiveRate = grossAnnual > 0 ? (netTax / grossAnnual) * 100 : 0;

  return {
    grossAnnual,
    taxableIncome,
    bracketBreakdown,
    rawTax,
    annualCredit,
    netTax,
    monthlyTax,
    effectiveRate,
  };
}

// ─── BTW Aangifte Hulp ────────────────────────────────────────────────────────

export interface VatSummary {
  totalInclVat: number;
  totalExclVat: number;
  totalVatCollected: number; // BTW op verkopen (afdragen)
  totalVatPaid: number; // BTW op inkopen (verrekenen)
  netVatPayable: number; // Af te dragen of terug te vragen
  deadline: string; // "vóór de 16e van de maand"
}

/**
 * Berekent BTW-overzicht voor een periode.
 * @param salesVat - Totaal BTW op verkooptransacties (SRD)
 * @param purchaseVat - Totaal BTW op inkoop/kosten (SRD)
 * @param month - Bijv. "2025-01"
 */
export function calculateVatSummary(
  salesVat: number,
  purchaseVat: number,
  month: string,
): VatSummary {
  const [year, mon] = month.split("-").map(Number);
  const nextMonth = mon === 12 ? `${year + 1}-01` : `${year}-${String(mon + 1).padStart(2, "0")}`;
  const deadline = `vóór 16 ${new Date(`${nextMonth}-01`).toLocaleString("nl-SR", { month: "long", year: "numeric" })}`;

  return {
    totalInclVat: 0, // caller fills in if needed
    totalExclVat: 0,
    totalVatCollected: salesVat,
    totalVatPaid: purchaseVat,
    netVatPayable: salesVat - purchaseVat,
    deadline,
  };
}

// ─── Threshold Warnings ───────────────────────────────────────────────────────

export interface TaxThresholdWarning {
  type: "approaching_tax_free" | "bracket_crossing";
  message: string;
  currentIncome: number;
  threshold: number;
  remainingBuffer: number;
}

/**
 * Genereert proactieve belastingwaarschuwingen op basis van huidig YTD-inkomen.
 */
export function getTaxThresholdWarnings(ytdIncome: number): TaxThresholdWarning[] {
  const warnings: TaxThresholdWarning[] = [];

  // Belastingvrije som
  if (ytdIncome >= TAX_FREE_ANNUAL * 0.85 && ytdIncome < TAX_FREE_ANNUAL) {
    warnings.push({
      type: "approaching_tax_free",
      message: `Je nadert de belastingvrije som van SRD ${TAX_FREE_ANNUAL.toLocaleString()}. Volgende inkomsten worden belast met 8%.`,
      currentIncome: ytdIncome,
      threshold: TAX_FREE_ANNUAL,
      remainingBuffer: TAX_FREE_ANNUAL - ytdIncome,
    });
  }

  // Schijf-overgangen
  const brackets = [TAX_FREE_ANNUAL + 42_000, TAX_FREE_ANNUAL + 84_000, TAX_FREE_ANNUAL + 126_000];
  for (const threshold of brackets) {
    if (ytdIncome >= threshold * 0.9 && ytdIncome < threshold) {
      warnings.push({
        type: "bracket_crossing",
        message: `Je nadert de belastingschijf-grens van SRD ${threshold.toLocaleString()}. Het tarief stijgt bij overschrijding.`,
        currentIncome: ytdIncome,
        threshold,
        remainingBuffer: threshold - ytdIncome,
      });
    }
  }

  return warnings;
}
