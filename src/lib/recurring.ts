import { create } from "zustand";
import type { CategoryKey, Currency } from "./types";

export type RecurringType = "income" | "expense";
export type Frequency = "weekly" | "monthly" | "yearly";

export interface RecurringItem {
  id: string;
  name: string;
  amount: number;
  currency: Currency;
  frequency: Frequency;
  dueDay: number; // day of month 1-28 or day of week 0-6
  dueMonth?: number; // month 0-11 (for yearly)
  category: CategoryKey;
  type: RecurringType;
  accountId?: string;
  createdAt: string;
  paidThisMonth?: string;
  autoPay?: boolean;
  paymentMethod?: "cash" | "digital";
}

const KEY = "suriledger-recurring-v1";
const uid = () => Math.random().toString(36).slice(2, 10);

function load(): RecurringItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as RecurringItem[]) : [];
  } catch {
    return [];
  }
}

function save(items: RecurringItem[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(items));
}

interface RState {
  items: RecurringItem[];
  add: (i: Omit<RecurringItem, "id" | "createdAt">) => void;
  update: (id: string, patch: Partial<RecurringItem>) => void;
  remove: (id: string) => void;
  togglePaid: (id: string) => void;
  setPaid: (id: string, marker: string) => void;
}

export const useRecurring = create<RState>((set, get) => ({
  items: load(),
  add: (i) => {
    const next = [{ ...i, id: uid(), createdAt: new Date().toISOString() }, ...get().items];
    save(next);
    set({ items: next });
  },
  update: (id, patch) => {
    const next = get().items.map((x) => (x.id === id ? { ...x, ...patch } : x));
    save(next);
    set({ items: next });
  },
  remove: (id) => {
    const next = get().items.filter((x) => x.id !== id);
    save(next);
    set({ items: next });
  },
  togglePaid: (id) => {
    const item = get().items.find(x => x.id === id);
    if (!item) return;

    const now = new Date();
    const marker = item.frequency === 'yearly' ? now.getFullYear().toString() : 
                   item.frequency === 'weekly' ? `${now.getFullYear()}-${Math.floor(now.getDate() / 7)}` : 
                   now.toISOString().slice(0, 7);

    const next = get().items.map((x) =>
      x.id === id ? { ...x, paidThisMonth: x.paidThisMonth === marker ? undefined : marker } : x,
    );
    save(next);
    set({ items: next });
  },
  setPaid: (id, marker) => {
    const next = get().items.map((x) => (x.id === id ? { ...x, paidThisMonth: marker } : x));
    save(next);
    set({ items: next });
  },
}));

export function recurringTotalsSRD(
  items: RecurringItem[],
  rates: { usdRate: number; eurRate: number },
) {
  let income = 0;
  let expense = 0;
  for (const it of items) {
    const r = it.currency === "USD" ? rates.usdRate : it.currency === "EUR" ? rates.eurRate : 1;
    const v = it.amount * r;
    if (it.type === "income") income += v;
    else expense += v;
  }
  return { income, expense, net: income - expense };
}

// ─── Business Analytics ──────────────────────────────────────────────────────

export interface SustainabilityScore {
  ratio: number; // percentage of revenue spent on overhead
  status: "healthy" | "warning" | "critical";
  message: string;
}

/**
 * Berekent de duurzaamheid van vaste lasten t.o.v. de omzet.
 */
export function calculateSustainability(
  items: RecurringItem[],
  totalOmzet: number,
  rates: { usdRate: number; eurRate: number },
): SustainabilityScore {
  const totals = recurringTotalsSRD(items, rates);
  const overhead = Math.abs(totals.expense);

  if (totalOmzet <= 0) {
    return { ratio: 100, status: "critical", message: "Geen omzet geregistreerd" };
  }

  const ratio = (overhead / totalOmzet) * 100;

  let status: SustainabilityScore["status"] = "healthy";
  let message = "Je vaste lasten zijn goed gedekt door je omzet.";

  if (ratio > 50) {
    status = "critical";
    message = "Kritiek: Vaste lasten beslaan meer dan 50% van je omzet.";
  } else if (ratio > 30) {
    status = "warning";
    message = "Aandacht: Je overhead kruipt omhoog t.o.v. je omzet.";
  }

  return { ratio, status, message };
}

export function isItemPaid(it: RecurringItem): boolean {
  const now = new Date();
  const ym = now.toISOString().slice(0, 7);
  const y = now.getFullYear().toString();
  const weekMarker = `${now.getFullYear()}-${Math.floor(now.getDate() / 7)}`;
  
  if (it.frequency === "monthly") return it.paidThisMonth === ym;
  if (it.frequency === "yearly") return it.paidThisMonth === y;
  if (it.frequency === "weekly") return it.paidThisMonth === weekMarker;
  return it.paidThisMonth === ym;
}
/**
 * Haalt alle posten op die nog niet verwerkt/betaald zijn.
 */
export function getUpcomingItems(items: RecurringItem[], dayOfMonth: number): RecurringItem[] {
  return items.filter((it) => !isItemPaid(it));
}
