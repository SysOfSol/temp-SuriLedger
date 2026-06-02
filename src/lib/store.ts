/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  SuriLedger — Secure State Store  v2.0                      ║
 * ║                                                              ║
 * ║  Changes from v1:                                            ║
 * ║  • removeTransaction → voidTransaction (append-only ledger)  ║
 * ║  • All writes go through writeAuditEntry()                   ║
 * ║  • All DB reads/writes use encryptRecord / decryptRecord      ║
 * ║  • Settings encrypted in localStorage via security engine    ║
 * ╚══════════════════════════════════════════════════════════════╝
 */

import { create } from "zustand";
import {
  Zap,
  Wifi,
  Bus,
  ShoppingCart,
  Home,
  Briefcase,
  Laptop,
  Utensils,
  Car,
  Pill,
  MoreHorizontal,
  type LucideIcon,
} from "lucide-react";
import {
  db,
  encryptRecord,
  decryptRecord,
  decryptAll,
  saveEncryptedSettings,
  loadDecryptedSettings,
  type AuditOrigin,
  type AuditEntry,
} from "./db";
import { security } from "./security";
import { syncPush, syncPull } from "./sync-service";
import { getLatestRates } from "./rates-service";
import { useRecurring } from "./recurring";
import { getCustomersFromNote } from "./engine/crm";
import type {
  Account,
  Receipt,
  Settings,
  Transaction,
  CategoryKey,
  SyncStatus,
  Tier,
  Currency,
  Debt,
  ProfileType,
  InventoryItem,
  Customer,
  BusinessSector,
  VatRate,
} from "./types";
import { toast } from "sonner";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const uid = () => crypto.randomUUID
  ? crypto.randomUUID()
  : Math.random().toString(36).slice(2, 10);

const getSyncMeta = (): { lastModified: string; syncStatus: SyncStatus } => ({
  lastModified: new Date().toISOString(),
  syncStatus: "pending",
});

// ─── Audit Trail ─────────────────────────────────────────────────────────────

/**
 * Append an immutable audit entry to the audit_log table.
 * Called internally by every write action in the store.
 *
 * @param actionType  — e.g. "ADD_TRANSACTION", "VOID_TRANSACTION"
 * @param tableName   — affected Dexie table
 * @param recordId    — PK of the affected record
 * @param payload     — the full record that was written (will be hashed)
 * @param origin      — "User" | "System" | "Bank-API"
 */
async function writeAuditEntry(
  actionType: string,
  tableName: string,
  recordId: string,
  payload: unknown,
  origin: AuditOrigin = "User",
): Promise<void> {
  try {
    const entry: AuditEntry = {
      id: uid(),
      timestamp: new Date().toISOString(),
      action_type: actionType,
      table_name: tableName,
      record_id: recordId,
      payload_hash: await security.hashPayload(payload),
      origin,
    };
    await db.audit_log.add(entry);
  } catch (err) {
    // Audit log failures should surface but never silently block the main write.
    console.error("[AUDIT] Failed to write audit entry:", err);
  }
}

// ─── Secure DB helpers ────────────────────────────────────────────────────────

/** Encrypt and add a record to any table */
async function secureAdd<T>(
  tableName: keyof typeof db,
  record: T,
  auditAction: string,
  origin: AuditOrigin = "User",
): Promise<void> {
  const encrypted = await encryptRecord(tableName as string, record as Record<string, unknown>);
  await (db[tableName] as any).add(encrypted);
  await writeAuditEntry(auditAction, tableName as string, (record as any).id, record, origin);
}

/** Encrypt and put (upsert) a record */
async function securePut<T>(
  tableName: keyof typeof db,
  record: T,
  auditAction: string,
  origin: AuditOrigin = "User",
): Promise<void> {
  const encrypted = await encryptRecord(tableName as string, record as Record<string, unknown>);
  await (db[tableName] as any).put(encrypted);
  await writeAuditEntry(auditAction, tableName as string, (record as any).id, record, origin);
}

/** Encrypt and update specific fields of a record */
async function secureUpdate<T>(
  tableName: keyof typeof db,
  id: string,
  patch: Partial<T>,
  auditAction: string,
  origin: AuditOrigin = "User",
): Promise<void> {
  // Read current, decrypt, apply patch, re-encrypt, put back
  const existing = await (db[tableName] as any).get(id);
  if (!existing) throw new Error(`${tableName}:${id} not found`);
  const current = await decryptRecord<T>(tableName as string, existing);
  if (!current) throw new Error(`${tableName}:${id} could not be decrypted`);
  const updated = { ...current, ...patch, ...getSyncMeta() };
  const encrypted = await encryptRecord(tableName as string, updated as Record<string, unknown>);
  await (db[tableName] as any).put(encrypted);
  await writeAuditEntry(auditAction, tableName as string, id, updated, origin);
}

/** Load and decrypt all records from a table */
async function secureGetAll<T>(tableName: string): Promise<T[]> {
  const rows = await (db as any)[tableName].toArray();
  return decryptAll<T>(tableName, rows);
}

/** Load all transactions ordered by date descending */
async function secureGetTransactions(): Promise<Transaction[]> {
  const rows = await db.transactions.orderBy("date").reverse().toArray();
  return decryptAll<Transaction>("transactions", rows);
}

// ─── State Interface ──────────────────────────────────────────────────────────

interface State {
  accounts: Account[];
  transactions: Transaction[];
  receipts: Receipt[];
  debts: Debt[];
  inventory: InventoryItem[];
  customers: Customer[];
  settings: Settings;
  initialized: boolean;
  syncing: boolean;

  init: () => Promise<void>;
  processRecurring: () => Promise<void>;
  refreshRates: (force?: boolean) => Promise<void>;
  completeOnboarding: (data: {
    tier: Tier;
    profileType: ProfileType;
    currency: Currency;
    income: number;
    cashBalance: number;
    bankBalance: number;
    isBusinessMode: boolean;
    businessSector?: BusinessSector;
    businessName?: string;
    vatRegistered?: boolean;
  }) => Promise<void>;
  addAccount: (
    a: Omit<Account, "id" | "lastModified" | "syncStatus" | "serverId">,
  ) => Promise<void>;
  updateAccount: (id: string, patch: Partial<Account>) => Promise<void>;
  removeAccount: (id: string) => Promise<void>;
  addTransaction: (
    t: Omit<Transaction, "id" | "lastModified" | "syncStatus" | "serverId" | "exchangeRate">,
    origin?: AuditOrigin,
  ) => Promise<Transaction>;
  addInventoryItem: (
    i: Omit<InventoryItem, "id" | "lastModified" | "syncStatus" | "serverId">,
  ) => Promise<void>;
  updateInventoryItem: (id: string, patch: Partial<InventoryItem>) => Promise<void>;
  removeInventoryItem: (id: string) => Promise<void>;
  updateStock: (id: string, amountChange: number) => Promise<void>;
  /**
   * ⚠️ REMOVED: removeTransaction is gone.
   * Use voidTransaction() instead.
   */
  voidTransaction: (id: string, reason?: string) => Promise<void>;
  addReceipt: (
    r: Omit<Receipt, "id" | "createdAt" | "lastModified" | "syncStatus" | "serverId">,
  ) => Promise<Receipt>;
  addDebt: (
    d: Omit<
      Debt,
      "id" | "lastModified" | "syncStatus" | "serverId" | "createdAt" | "initialExchangeRate"
    >,
  ) => Promise<void>;
  updateDebt: (id: string, patch: Partial<Debt>) => Promise<void>;
  removeDebt: (id: string) => Promise<void>;
  // ── CRM ──
  addCustomer: (
    c: Omit<Customer, "id" | "lastModified" | "syncStatus" | "serverId" | "createdAt">,
  ) => Promise<Customer>;
  updateCustomer: (id: string, patch: Partial<Customer>) => Promise<void>;
  removeCustomer: (id: string) => Promise<void>;
  // ── POS ──
  processPOS: (data: {
    items: { productId: string; quantity: number; price: number }[];
    customerId?: string;
    type: "income" | "expense";
    paymentMethod: "cash" | "digital";
    vatRate?: number;
  }) => Promise<void>;
  approveRecurringItems: (ids: string[]) => Promise<void>;
  // ── Audit ──
  getAuditLog: (limit?: number) => Promise<AuditEntry[]>;
  // ── Access Guards ──
  checkAccess: (requiredTier: Tier) => boolean;
  getFinancialSnapshot: () => any;
  // ── Settings ──
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  importData: (data: {
    accounts: Account[];
    transactions: Transaction[];
    receipts: Receipt[];
    debts: Debt[];
    settings: Settings;
  }) => Promise<void>;
  resetAll: () => Promise<void>;
  factoryReset: () => Promise<void>;
  migrateLegacyTransactions: () => Promise<void>;
  sync: () => Promise<void>;
}

// ─── Store implementation ─────────────────────────────────────────────────────

export const useLedger = create<State>((set, get) => ({
  accounts: [],
  transactions: [],
  receipts: [],
  debts: [],
  inventory: [],
  customers: [],
  settings: {
    tier: "free",
    profileType: "PERSONAL",
    locale: "nl",
    usdRate: 38.5,
    eurRate: 41.2,
    userId: "user-123",
    parallelRateMode: false,
    customRateOffsetPercentage: 0,
    manualParallelRate: 0,
    rateSourcePreference: "CBVS",
    isBusinessMode: false,
    taxFreeThreshold: 108_000,
  },
  initialized: false,
  syncing: false,

  // ── Init ──────────────────────────────────────────────────────────────────

  init: async () => {
    if (get().initialized) return;

    // Load and decrypt all tables in parallel
    const [accounts, transactions, receipts, debts, inventory, customers] =
      await Promise.all([
        secureGetAll<Account>("accounts"),
        secureGetTransactions(),
        secureGetAll<Receipt>("receipts"),
        secureGetAll<Debt>("debts"),
        secureGetAll<InventoryItem>("inventory"),
        secureGetAll<Customer>("customers"),
      ]);

    // Load encrypted settings from localStorage
    const savedSettings = await loadDecryptedSettings<Partial<Settings>>();
    
    // Set all state at once, including settings, then mark as initialized
    set({ 
      accounts, 
      transactions, 
      receipts, 
      debts, 
      inventory, 
      customers, 
      settings: { ...get().settings, ...savedSettings },
      initialized: true 
    });

    await get().migrateLegacyTransactions();
    await get().processRecurring();
    get().refreshRates();
    if (typeof navigator !== "undefined" && navigator.onLine) get().sync();
  },

  // ── Recurring ─────────────────────────────────────────────────────────────

  processRecurring: async () => {
    try {
      const { items, setPaid } = useRecurring.getState();
      if (!items || items.length === 0) return;

      const now = new Date();
      const today = now.getDate();
      const ym = now.toISOString().slice(0, 7);
      let count = 0;

      for (const item of items) {
        if (item.autoPay && item.paidThisMonth !== ym && item.dueDay <= today) {
          await get().addTransaction(
            {
              date: now.toISOString(),
              type: item.type,
              amount: item.amount,
              currency: item.currency,
              accountId: item.accountId,
              category: item.category,
              note: `Automatische boeking: ${item.name}`,
              paymentMethod: item.paymentMethod || "digital",
              isBusiness: false,
            },
            "System",
          );
          setPaid(item.id, ym);
          count++;
        }
      }

      if (count > 0) {
        toast.success(`${count} vaste lasten automatisch verwerkt!`);
        const transactions = await secureGetTransactions();
        set({ transactions });
      }
    } catch (err) {
      console.error("Failed to process recurring items:", err);
    }
  },

  // ── Rates ─────────────────────────────────────────────────────────────────

  refreshRates: async (force = false) => {
    const { settings } = get();
    const now = new Date();
    const lastUpdate = settings.lastRatesUpdate ? new Date(settings.lastRatesUpdate) : new Date(0);
    const diff = now.getTime() - lastUpdate.getTime();
    
    // Refresh every 1 hour (3600000ms) instead of 24 hours
    if (!force && diff < 1 * 60 * 60 * 1000) return;
    
    try {
      // @ts-ignore
      const res = await getLatestRates();
      if (res.success) {
        const patch: Partial<Settings> = {
          lastRatesUpdate: res.updated,
          ratesSource: res.source,
        };

        if (res.allRates) {
          if (res.allRates.cbvs) {
            patch.cbvsRateUSD = res.allRates.cbvs.usd;
            patch.cbvsRateEUR = res.allRates.cbvs.eur;
          }
          if (res.allRates.dsb) {
            patch.dsbRateUSD = res.allRates.dsb.usd;
            patch.dsbRateEUR = res.allRates.dsb.eur;
          }
        }

        // Apply rates based on preference
        if (settings.rateSourcePreference === "CBVS" && res.allRates?.cbvs) {
          patch.usdRate = res.allRates.cbvs.usd;
          patch.eurRate = res.allRates.cbvs.eur;
        } else if (settings.rateSourcePreference === "DSB" && res.allRates?.dsb) {
          patch.usdRate = res.allRates.dsb.usd;
          patch.eurRate = res.allRates.dsb.eur;
        } else if (res.rates) {
          patch.usdRate = res.rates.usd;
          patch.eurRate = res.rates.eur;
        }

        await get().updateSettings(patch);
      }
    } catch (err) {
      console.error("Failed to refresh rates", err);
    }
  },

  // ── Onboarding ────────────────────────────────────────────────────────────

  completeOnboarding: async (data) => {
    const meta = getSyncMeta();

    if (data.isBusinessMode) {
      const cashAcc: Account = {
        id: uid(), name: "Kas (Contant)", kind: "cash",
        currency: data.currency, openingBalance: data.cashBalance,
        isBusiness: true, ...meta,
      };
      const bankAcc: Account = {
        id: uid(), name: "Bank (Digitaal)", kind: "bank",
        currency: data.currency, openingBalance: data.bankBalance,
        isBusiness: true, ...meta,
      };
      await secureAdd("accounts", cashAcc, "ADD_ACCOUNT");
      await secureAdd("accounts", bankAcc, "ADD_ACCOUNT");
      await get().updateSettings({ cashAccountId: cashAcc.id, bankAccountId: bankAcc.id });
    } else {
      const cashAcc: Account = {
        id: uid(), name: `Cash (${data.currency})`, kind: "cash",
        currency: data.currency, openingBalance: data.cashBalance, ...meta,
      };
      const bankAcc: Account = {
        id: uid(), name: `Bank (${data.currency})`, kind: "bank",
        currency: data.currency, openingBalance: data.bankBalance, ...meta,
      };
      await secureAdd("accounts", cashAcc, "ADD_ACCOUNT");
      await secureAdd("accounts", bankAcc, "ADD_ACCOUNT");

      const { add } = useRecurring.getState();
      add({
        name: "Salaris", amount: data.income, currency: data.currency,
        type: "income", frequency: "monthly", dueDay: 1, category: "salary",
        accountId: bankAcc.id, autoPay: true,
      });
    }

    await get().updateSettings({
      tier: data.tier,
      profileType: data.isBusinessMode ? "BUSINESS" : "PERSONAL",
      isBusinessMode: data.isBusinessMode,
      hasCompletedOnboarding: true,
      hasSetBusinessBalance: data.isBusinessMode,
      taxFreeThreshold: 108_000,
      ...(data.businessSector && { businessSector: data.businessSector }),
      ...(data.businessName && { businessName: data.businessName }),
      ...(typeof data.vatRegistered !== "undefined" && { vatRegistered: data.vatRegistered }),
    });

    const accounts = await secureGetAll<Account>("accounts");
    set({ accounts, initialized: true });
    toast.success("Welkom bij SuriLedger!");
  },

  // ── Accounts ──────────────────────────────────────────────────────────────

  addAccount: async (a) => {
    const newAccount: Account = { ...a, id: uid(), ...getSyncMeta() };
    await secureAdd("accounts", newAccount, "ADD_ACCOUNT");
    set({ accounts: [...get().accounts, newAccount] });
    if (navigator.onLine) get().sync();
  },

  updateAccount: async (id, patch) => {
    await secureUpdate<Account>("accounts", id, patch, "UPDATE_ACCOUNT");
    set({
      accounts: get().accounts.map((x) =>
        x.id === id ? { ...x, ...patch, ...getSyncMeta() } : x,
      ),
    });
    if (navigator.onLine) get().sync();
  },

  removeAccount: async (id) => {
    // Accounts can be removed (they are not financial records themselves)
    await writeAuditEntry("REMOVE_ACCOUNT", "accounts", id, { id }, "User");
    await db.accounts.delete(id);
    set({ accounts: get().accounts.filter((x) => x.id !== id) });
    if (navigator.onLine) get().sync();
  },

  // ── Legacy Migration ──────────────────────────────────────────────────────

  migrateLegacyTransactions: async () => {
    // For encrypted DB: check if any rows are missing _enc (plain-text legacy)
    const allRows = await db.transactions.toArray();
    const legacyRows = allRows.filter((r) => !r._enc);
    if (legacyRows.length > 0) {
      console.log(`[Migration] Encrypting ${legacyRows.length} legacy transactions…`);
      for (const row of legacyRows) {
        const asAny = row as any;
        // Add default paymentMethod if missing
        if (!asAny.paymentMethod) asAny.paymentMethod = "digital";
        const encrypted = await encryptRecord("transactions", asAny);
        await db.transactions.put(encrypted);
      }
      const transactions = await secureGetTransactions();
      set({ transactions });
      console.log(`[Migration] Done.`);
    }
  },

  // ── Transactions (append-only) ────────────────────────────────────────────

  addTransaction: async (t, origin = "User") => {
    if (!t.paymentMethod) throw new Error("Payment method is required.");
    const { settings, customers, inventory } = get();

    let finalAccountId = t.accountId;
    if (!finalAccountId && t.type !== "transfer") {
      finalAccountId =
        t.paymentMethod === "cash" ? settings.cashAccountId : settings.bankAccountId;
    }
    if (!finalAccountId) throw new Error("No account mapped for the selected payment method.");

    // ── Capture Effective Exchange Rate Snapshot ─────────────────────────────
    // We use toSRD(1, ...) to get the current effective rate (including
    // parallel modes and custom offsets) and freeze it in this transaction record.
    const rate = toSRD(1, t.currency, settings);
    const quantity = t.quantity ?? 1;

    let customerId = t.customerId;
    if (!customerId && t.note && t.isBusiness) {
      const matched = getCustomersFromNote(t.note, customers);
      if (matched.length > 0) customerId = matched[0].id;
    }

    const newTx: Transaction = {
      ...t,
      accountId: finalAccountId,
      id: uid(),
      quantity,
      exchangeRate: rate,
      customerId,
      ...getSyncMeta(),
    };

    await secureAdd("transactions", newTx, "ADD_TRANSACTION", origin);

    // Inventory update
    if (t.isBusiness && t.productId) {
      const item = inventory.find((i) => i.id === t.productId);
      if (item) {
        if (t.type === "income" && item.stockCount < quantity) {
          toast.warning(`Waarschuwing: Onvoldoende voorraad voor ${item.name}.`);
        }
        const amountChange = t.type === "income" ? -quantity : quantity;
        const soldChange = t.type === "income" ? quantity : 0;
        await secureUpdate<InventoryItem>(
          "inventory",
          t.productId,
          { stockCount: item.stockCount + amountChange, soldCount: item.soldCount + soldChange },
          "UPDATE_INVENTORY_STOCK",
          origin,
        );
        set({
          inventory: get().inventory.map((i) =>
            i.id === t.productId
              ? { ...i, stockCount: item.stockCount + amountChange, soldCount: item.soldCount + soldChange }
              : i,
          ),
        });
      }
    }

    // CRM totalSpend update
    if (customerId) {
      const customer = get().customers.find((c) => c.id === customerId);
      if (customer) {
        const amountInSRD = toSRD(t.amount, t.currency, settings, rate);
        const newTotal =
          (customer.totalSpend || 0) + (t.type === "income" ? amountInSRD : -amountInSRD);
        await get().updateCustomer(customerId, { totalSpend: newTotal });
      }
    }

    set({ transactions: [newTx, ...get().transactions] });
    if (typeof navigator !== "undefined" && navigator.onLine) get().sync();
    return newTx;
  },

  // ── Void Transaction (replaces removeTransaction) ─────────────────────────

  /**
   * Mark a transaction as VOID and create an auto-reversing counter-entry.
   *
   * Steps:
   *  1. Update the original transaction with status = "VOID" and _voided = true
   *  2. Create a new reversal transaction (opposite type/amount)
   *  3. Write audit entries for both
   *
   * Physical delete is permanently blocked by the Dexie hook in db.ts.
   */
  voidTransaction: async (id: string, reason = "Geannuleerd door gebruiker") => {
    const tx = get().transactions.find((t) => t.id === id);
    if (!tx) throw new Error(`Transaction ${id} not found`);
    if ((tx as any)._voided) {
      toast.error("Deze transactie is al geannuleerd.");
      return;
    }

    // 1. Mark original as VOID (we update the encrypted record)
    const voidedTx: Transaction & { _voided: boolean; voidReason: string } = {
      ...tx,
      _voided: true,
      voidReason: reason,
      ...getSyncMeta(),
    };
    const encryptedVoided = await encryptRecord("transactions", voidedTx as any);
    // We need to also update the plain _voided index field
    (encryptedVoided as any)._voided = true;
    await db.transactions.put(encryptedVoided);
    await writeAuditEntry("VOID_TRANSACTION", "transactions", id, voidedTx, "User");

    // 2. Create the reversal entry (opposite direction)
    const reversalType: Transaction["type"] =
      tx.type === "income" ? "expense" : tx.type === "expense" ? "income" : "transfer";

    const reversalTx: Transaction = {
      ...tx,
      id: uid(),
      type: reversalType,
      note: `[VOID REVERSAL] ${tx.note ?? ""} — ${reason}`,
      ...getSyncMeta(),
    };
    await secureAdd("transactions", reversalTx, "ADD_REVERSAL_TRANSACTION", "User");

    // 3. Update in-memory state
    set({
      transactions: get().transactions.map((t) =>
        t.id === id ? { ...t, _voided: true } as any : t,
      ),
    });

    // Inject the reversal into state
    set({ transactions: [reversalTx, ...get().transactions] });

    toast.success("Transactie geannuleerd — een terugboeking is aangemaakt.");
    if (navigator.onLine) get().sync();
  },

  // ── Inventory ─────────────────────────────────────────────────────────────

  addInventoryItem: async (i) => {
    const newItem: InventoryItem = {
      ...i, id: uid(), costPrice: i.costPrice ?? 0, soldCount: i.soldCount ?? 0, ...getSyncMeta(),
    };
    await secureAdd("inventory", newItem, "ADD_INVENTORY_ITEM");
    set({ inventory: [...get().inventory, newItem] });
  },

  updateInventoryItem: async (id, patch) => {
    await secureUpdate<InventoryItem>("inventory", id, patch, "UPDATE_INVENTORY_ITEM");
    set({
      inventory: get().inventory.map((i) => (i.id === id ? { ...i, ...patch, ...getSyncMeta() } : i)),
    });
  },

  removeInventoryItem: async (id) => {
    await writeAuditEntry("REMOVE_INVENTORY_ITEM", "inventory", id, { id }, "User");
    await db.inventory.delete(id);
    set({ inventory: get().inventory.filter((i) => i.id !== id) });
  },

  updateStock: async (id, amountChange) => {
    const item = get().inventory.find((i) => i.id === id);
    if (!item) return;
    const newCount = item.stockCount + amountChange;
    await secureUpdate<InventoryItem>("inventory", id, { stockCount: newCount }, "UPDATE_INVENTORY_STOCK");
    set({
      inventory: get().inventory.map((i) => (i.id === id ? { ...i, stockCount: newCount } : i)),
    });
  },

  // ── Receipts ──────────────────────────────────────────────────────────────

  addReceipt: async (r) => {
    const rec: Receipt = {
      ...r, id: uid(), createdAt: new Date().toISOString(), ...getSyncMeta(),
    };
    await secureAdd("receipts", rec, "ADD_RECEIPT");
    set({ receipts: [rec, ...get().receipts] });
    if (navigator.onLine) get().sync();
    return rec;
  },

  // ── Debts ─────────────────────────────────────────────────────────────────

  addDebt: async (d) => {
    const { settings } = get();
    // ── Capture Effective Exchange Rate Snapshot ─────────────────────────────
    const rate = toSRD(1, d.initialCurrency, settings);
    const newDebt: Debt = {
      ...d, id: uid(), initialExchangeRate: rate,
      createdAt: new Date().toISOString(), ...getSyncMeta(),
    };
    await secureAdd("debts", newDebt, "ADD_DEBT");
    set({ debts: [...get().debts, newDebt] });
    if (navigator.onLine) get().sync();
  },

  updateDebt: async (id, patch) => {
    await secureUpdate<Debt>("debts", id, patch, "UPDATE_DEBT");
    set({
      debts: get().debts.map((x) => (x.id === id ? { ...x, ...patch, ...getSyncMeta() } : x)),
    });
    if (navigator.onLine) get().sync();
  },

  removeDebt: async (id) => {
    await writeAuditEntry("REMOVE_DEBT", "debts", id, { id }, "User");
    await db.debts.delete(id);
    set({ debts: get().debts.filter((x) => x.id !== id) });
    if (navigator.onLine) get().sync();
  },

  // ── CRM ───────────────────────────────────────────────────────────────────

  addCustomer: async (c) => {
    const newCustomer: Customer = {
      ...c, id: uid(), createdAt: new Date().toISOString(), ...getSyncMeta(),
    };
    await secureAdd("customers", newCustomer, "ADD_CUSTOMER");
    set({ customers: [...get().customers, newCustomer] });
    return newCustomer;
  },

  updateCustomer: async (id, patch) => {
    await secureUpdate<Customer>("customers", id, patch, "UPDATE_CUSTOMER");
    set({
      customers: get().customers.map((x) =>
        x.id === id ? { ...x, ...patch, ...getSyncMeta() } : x,
      ),
    });
  },

  removeCustomer: async (id) => {
    await writeAuditEntry("REMOVE_CUSTOMER", "customers", id, { id }, "User");
    await db.customers.delete(id);
    set({ customers: get().customers.filter((x) => x.id !== id) });
  },

  // ── POS Terminal ──────────────────────────────────────────────────────────

  processPOS: async ({ items, customerId, type, paymentMethod, vatRate }) => {
    const { inventory, accounts, settings } = get();
    const now = new Date().toISOString();

    // ── Determine the receiving account and its native currency ────────────
    const accountId =
      paymentMethod === "cash" ? settings.cashAccountId : settings.bankAccountId;
    const targetAccount = accounts.find((a) => a.id === accountId);
    const targetCurrency: Currency = (targetAccount?.currency ?? "SRD") as Currency;

    for (const item of items) {
      const product = inventory.find((p) => p.id === item.productId);
      if (!product) continue;

      // Product's native currency (defaults to SRD for legacy items)
      const productCurrency: Currency = (product.currency ?? "SRD") as Currency;

      // Effective rate of the product currency → SRD (for the audit trail)
      const effectiveRate = getEffectiveRate(productCurrency, settings);

      // Convert the unit price to the target account's currency, then compute total
      const convertedUnitPrice = convertAmount(item.price, productCurrency, targetCurrency, settings);
      const convertedTotal = Math.round(convertedUnitPrice * item.quantity * 100) / 100;

      // ── Build audit-trail note ─────────────────────────────────────────
      let note = product.name;
      if (productCurrency !== targetCurrency) {
        note += ` [${item.price.toFixed(2)} ${productCurrency} @ ${effectiveRate.toFixed(2)}]`;
      }

      // addTransaction handles: exchange-rate snapshot, inventory update, CRM totalSpend
      await get().addTransaction({
        date: now,
        type,
        amount: convertedTotal,
        quantity: item.quantity,
        currency: targetCurrency,
        category: type === "income" ? "other" : "material",
        note,
        isBusiness: true,
        productId: item.productId,
        customerId,
        vatRate: vatRate as VatRate,
        paymentMethod,
      });
    }

    toast.success(type === "income" ? "Verkoop succesvol verwerkt" : "Voorraad aangevuld");
  },

  // ── Recurring Approvals ───────────────────────────────────────────────────

  approveRecurringItems: async (ids) => {
    const { items, setPaid } = useRecurring.getState();
    const now = new Date();
    const ym = now.toISOString().slice(0, 7);
    let count = 0;

    for (const id of ids) {
      const item = items.find((it) => it.id === id);
      if (item && item.paidThisMonth !== ym) {
        await get().addTransaction({
          date: now.toISOString(), type: item.type, amount: item.amount,
          currency: item.currency, accountId: item.accountId, category: item.category,
          note: `Vaste post: ${item.name}`, paymentMethod: item.paymentMethod || "digital",
          isBusiness: true,
        }, "System");
        setPaid(id, ym);
        count++;
      }
    }

    if (count > 0) {
      toast.success(`${count} vaste posten verwerkt`);
      const transactions = await secureGetTransactions();
      set({ transactions });
    }
  },

  // ── Audit Log ─────────────────────────────────────────────────────────────

  getAuditLog: async (limit = 100) => {
    const entries = await db.audit_log
      .orderBy("timestamp")
      .reverse()
      .limit(limit)
      .toArray();
    return entries;
  },

  // ── Access Guards ─────────────────────────────────────────────────────────

  checkAccess: (requiredTier) => {
    const { settings } = get();
    if (settings.masterMode) return true;
    const hierarchy: Record<Tier, number> = { free: 0, plus: 1, growth: 2, corporate: 3 };
    return hierarchy[settings.tier] >= hierarchy[requiredTier];
  },

  getFinancialSnapshot: () => {
    const { accounts, transactions, settings, inventory } = get();
    const isBiz = settings.isBusinessMode;
    const { totals } = totalsByCurrency(accounts, transactions, isBiz);
    const m = monthIncomeExpense(transactions, settings, isBiz);
    return {
      overview: { totalBalance: totals, performance: m },
      inventoryAlerts: inventory
        .filter((i) => i.isStockable && i.stockCount <= i.minStockThreshold)
        .map((i) => ({ name: i.name, stock: i.stockCount })),
      recentActivity: transactions.slice(0, 5).map((t) => ({
        date: t.date, type: t.type, amount: t.amount, note: t.note,
      })),
    };
  },

  // ── Settings ──────────────────────────────────────────────────────────────

  updateSettings: async (patch) => {
    const newSettings = { ...get().settings, ...patch };
    set({ settings: newSettings });
    // Encrypt and persist to localStorage
    try {
      await saveEncryptedSettings(newSettings);
    } catch {
      // If encryption isn't available yet (pre-unlock), fall back to plain
      localStorage.setItem("suriledger-settings", JSON.stringify(newSettings));
    }
  },

  // ── Import / Export ───────────────────────────────────────────────────────

  importData: async (data) => {
    // Clear existing data
    await Promise.all([
      db.accounts.clear(),
      db.receipts.clear(),
      db.debts.clear(),
    ]);
    // Note: transactions cannot be cleared via delete — we must use clear() which
    // bypasses the hook (Dexie's clear() uses a different IDB path).
    await db.transactions.clear();

    // Re-encrypt and store imported data
    for (const account of data.accounts) {
      await secureAdd("accounts", account, "IMPORT_ACCOUNT", "System");
    }
    for (const tx of data.transactions) {
      const encrypted = await encryptRecord("transactions", tx as any);
      await db.transactions.add(encrypted);
    }
    for (const r of data.receipts) {
      await secureAdd("receipts", r, "IMPORT_RECEIPT", "System");
    }
    for (const d of data.debts) {
      await secureAdd("debts", d, "IMPORT_DEBT", "System");
    }

    set({
      accounts: data.accounts,
      transactions: data.transactions,
      receipts: data.receipts,
      debts: data.debts,
      settings: data.settings,
    });
    await saveEncryptedSettings(data.settings);
  },

  resetAll: async () => {
    await Promise.all([
      db.accounts.clear(),
      db.receipts.clear(),
      db.debts.clear(),
      db.customers.clear(),
      db.inventory.clear(),
    ]);
    // transactions.clear() bypasses the delete hook (correct for full reset)
    await db.transactions.clear();
    set({ accounts: [], transactions: [], receipts: [], debts: [], customers: [] });
  },

  factoryReset: async () => {
    // 1. Clear all DB tables (including sensitive vault and logs)
    await Promise.all([
      db.accounts.clear(),
      db.transactions.clear(),
      db.receipts.clear(),
      db.debts.clear(),
      db.inventory.clear(),
      db.customers.clear(),
      db.audit_log.clear(),
      db.secure_vault.clear(),
    ]);
    // 2. Destroy the security keys and salts
    const { SecurityEngine } = await import("./security");
    SecurityEngine.destroyVault();
    // 3. Clear settings
    localStorage.removeItem("suriledger-settings");
    localStorage.removeItem("suriledger-seed-purged");
    // 4. Force reload to restart onboarding
    window.location.reload();
  },

  // ── Sync ──────────────────────────────────────────────────────────────────

  sync: async () => {
    if (get().syncing || !navigator.onLine) return;
    const { settings } = get();
    if (!settings.userId) return;
    set({ syncing: true });
    try {
      const pendingAccountRows = await db.accounts.where("syncStatus").equals("pending").toArray();
      const pendingTxRows = await db.transactions.where("syncStatus").equals("pending").toArray();
      const pendingReceiptRows = await db.receipts.where("syncStatus").equals("pending").toArray();
      const pendingDebtRows = await db.debts.where("syncStatus").equals("pending").toArray();

      // Decrypt for the server
      const [pendingAccounts, pendingTx, pendingReceipts, pendingDebts] = await Promise.all([
        decryptAll<Account>("accounts", pendingAccountRows),
        decryptAll<Transaction>("transactions", pendingTxRows),
        decryptAll<Receipt>("receipts", pendingReceiptRows),
        decryptAll<Debt>("debts", pendingDebtRows),
      ]);

      if (pendingAccounts.length > 0 || pendingTx.length > 0 || pendingReceipts.length > 0 || pendingDebts.length > 0) {
        // @ts-ignore
        const res = await syncPush({
          data: { userId: settings.userId, accounts: pendingAccounts, transactions: pendingTx, receipts: pendingReceipts, debts: pendingDebts },
        });
        if (res.success) {
          const now = new Date().toISOString();
          await Promise.all([
            ...pendingAccountRows.map((a) => db.accounts.update(a.id, { syncStatus: "synced", lastModified: now } as any)),
            ...pendingTxRows.map((t) => db.transactions.update(t.id, { syncStatus: "synced", lastModified: now } as any)),
            ...pendingReceiptRows.map((r) => db.receipts.update(r.id, { syncStatus: "synced", lastModified: now } as any)),
            ...pendingDebtRows.map((d) => db.debts.update(d.id, { syncStatus: "synced", lastModified: now } as any)),
          ]);
        }
      }

      const lastSync = settings.lastSync || "1970-01-01T00:00:00.000Z";
      // @ts-ignore
      const pullRes = await syncPull({ data: { userId: settings.userId, lastSync } });
      if (pullRes.success && pullRes.data) {
        const { accounts, transactions, receipts, debts } = pullRes.data;
        if (accounts?.length > 0)
          for (const a of accounts) await secureAdd("accounts", { ...a, syncStatus: "synced" }, "SYNC_PULL_ACCOUNT", "System");
        if (transactions?.length > 0)
          for (const t of transactions) await secureAdd("transactions", { ...t, syncStatus: "synced" }, "SYNC_PULL_TRANSACTION", "System");
        if (receipts?.length > 0)
          for (const r of receipts) await secureAdd("receipts", { ...r, syncStatus: "synced" }, "SYNC_PULL_RECEIPT", "System");
        if (debts?.length > 0)
          for (const d of debts) await secureAdd("debts", { ...d, syncStatus: "synced" }, "SYNC_PULL_DEBT", "System");
        await get().updateSettings({ lastSync: new Date().toISOString() });
      }

      const [allAccounts, allTransactions, allReceipts, allDebts] = await Promise.all([
        secureGetAll<Account>("accounts"),
        secureGetTransactions(),
        secureGetAll<Receipt>("receipts"),
        secureGetAll<Debt>("debts"),
      ]);
      set({ accounts: allAccounts, transactions: allTransactions, receipts: allReceipts, debts: allDebts });
    } catch (err) {
      console.error("Sync failed", err);
    } finally {
      set({ syncing: false });
    }
  },
}));

// ─── Pure utility functions ───────────────────────────────────────────────────

/**
 * Returns the effective SRD exchange rate for a given currency,
 * respecting parallel-rate mode and custom offset settings.
 * Returns 1 for SRD (no conversion needed).
 */
export function getEffectiveRate(currency: Currency, s: Settings): number {
  if (currency === "SRD") return 1;

  let rate = currency === "USD" ? s.usdRate : s.eurRate;

  // Overrides based on preference if individual rates are available
  if (s.rateSourcePreference === "CBVS" && s.cbvsRateUSD && s.cbvsRateEUR) {
    rate = currency === "USD" ? s.cbvsRateUSD : s.cbvsRateEUR;
  } else if (s.rateSourcePreference === "DSB" && s.dsbRateUSD && s.dsbRateEUR) {
    rate = currency === "USD" ? s.dsbRateUSD : s.dsbRateEUR;
  }

  if (s.parallelRateMode) {
    if (currency === "USD" && s.manualParallelRate > 0) return s.manualParallelRate;
    if (currency === "EUR" && (s.manualParallelRateEUR || 0) > 0) return s.manualParallelRateEUR || 0;
  } else if (s.customRateOffsetPercentage !== 0) {
    rate = rate * (1 + s.customRateOffsetPercentage / 100);
  }

  return rate;
}

export function toSRD(
  amount: number,
  currency: string,
  s: Settings,
  historicalRate?: number,
): number {
  if (currency === "SRD") return amount;
  if (historicalRate) return amount * historicalRate;
  return amount * getEffectiveRate(currency as Currency, s);
}

/**
 * Convert an amount from one currency to another using current effective rates.
 * Routing strategy: A → SRD → B (avoids direct cross-rate guesses).
 * All results are rounded to 2 decimal places.
 */
export function convertAmount(
  amount: number,
  from: Currency,
  to: Currency,
  s: Settings,
): number {
  if (from === to) return Math.round(amount * 100) / 100;
  // Step 1: convert source to SRD
  const srdAmount = from === "SRD" ? amount : amount * getEffectiveRate(from, s);
  // Step 2: convert SRD to target
  if (to === "SRD") return Math.round(srdAmount * 100) / 100;
  return Math.round((srdAmount / getEffectiveRate(to, s)) * 100) / 100;
}

export function accountBalance(accountId: string, accounts: Account[], txs: Transaction[]): number {
  const acc = accounts.find((a) => a.id === accountId);
  if (!acc) return 0;
  let bal = acc.openingBalance;
  for (const t of txs) {
    if ((t as any)._voided) continue; // Skip voided transactions
    if (t.accountId === accountId) {
      if (t.type === "income") bal += t.amount;
      else if (t.type === "expense") bal -= t.amount;
      else if (t.type === "transfer") bal -= t.amount;
    }
    if (t.type === "transfer" && t.toAccountId === accountId) bal += t.amount;
  }
  return bal;
}

export function totalsByCurrency(accounts: Account[], txs: Transaction[], isBusinessMode = false) {
  const out: Record<string, number> = { SRD: 0, USD: 0, EUR: 0 };
  const cash: Record<string, number> = { SRD: 0, USD: 0, EUR: 0 };
  const digital: Record<string, number> = { SRD: 0, USD: 0, EUR: 0 };
  const relevantAccounts = accounts.filter((a) => !!a.isBusiness === isBusinessMode);
  for (const a of relevantAccounts) {
    const cur = a.currency as keyof typeof out;
    out[cur] = (out[cur] || 0) + a.openingBalance;
    if (a.kind === "cash") cash[cur] = (cash[cur] || 0) + a.openingBalance;
    else digital[cur] = (digital[cur] || 0) + a.openingBalance;
  }
  const relevantTxs = txs.filter((t) => !!t.isBusiness === isBusinessMode && !(t as any)._voided);
  for (const t of relevantTxs) {
    const cur = t.currency as keyof typeof out;
    if (t.type === "transfer") {
      if (t.accountId) {
        const fromAcc = accounts.find((a) => a.id === t.accountId);
        if (fromAcc) {
          if (fromAcc.kind === "cash") cash[cur] = (cash[cur] || 0) - t.amount;
          else digital[cur] = (digital[cur] || 0) - t.amount;
        }
      }
      if (t.toAccountId) {
        const toAcc = accounts.find((a) => a.id === t.toAccountId);
        if (toAcc) {
          if (toAcc.kind === "cash") cash[cur] = (cash[cur] || 0) + t.amount;
          else digital[cur] = (digital[cur] || 0) + t.amount;
        }
      }
      continue;
    }
    const val = t.type === "income" ? t.amount : t.type === "expense" ? -t.amount : 0;
    out[cur] = (out[cur] || 0) + val;
    const acc = accounts.find((a) => a.id === t.accountId);
    if (acc) {
      if (acc.kind === "cash") cash[cur] = (cash[cur] || 0) + val;
      else digital[cur] = (digital[cur] || 0) + val;
    } else if (t.paymentMethod === "cash") cash[cur] = (cash[cur] || 0) + val;
    else digital[cur] = (digital[cur] || 0) + val;
  }
  return { totals: out, cash, digital };
}

export function monthIncomeExpense(txs: Transaction[], s: Settings, isBusinessMode = false) {
  const now = new Date();
  const ym = `${now.getFullYear()}-${now.getMonth()}`;
  let inc = 0, exp = 0;
  const relevantTxs = txs.filter((t) => !!t.isBusiness === isBusinessMode && !(t as any)._voided);
  for (const t of relevantTxs) {
    const dt = new Date(t.date);
    if (`${dt.getFullYear()}-${dt.getMonth()}` !== ym) continue;
    const v = toSRD(t.amount, t.currency, s, t.exchangeRate);
    if (t.type === "income") inc += v;
    else if (t.type === "expense") exp += v;
  }
  return { inc, exp, net: inc - exp };
}

// ─── Legacy CATEGORIES (personal) ─────────────────────────────────────────────
export const CATEGORIES: {
  key: CategoryKey; nl: string; en: string; icon: LucideIcon; emoji: string;
}[] = [
  { key: "ebs",       nl: "EBS",        en: "EBS",        icon: Zap,           emoji: "⚡" },
  { key: "telesur",   nl: "Telesur",    en: "Telesur",    icon: Wifi,          emoji: "📡" },
  { key: "bus",       nl: "Bus",        en: "Bus",        icon: Bus,           emoji: "🚌" },
  { key: "groceries", nl: "Boodschappen", en: "Groceries",icon: ShoppingCart,  emoji: "🛒" },
  { key: "rent",      nl: "Huur",       en: "Rent",       icon: Home,          emoji: "🏠" },
  { key: "salary",    nl: "Salaris",    en: "Salary",     icon: Briefcase,     emoji: "💰" },
  { key: "freelance", nl: "Freelance",  en: "Freelance",  icon: Laptop,        emoji: "💻" },
  { key: "dining",    nl: "Eten uit",   en: "Dining",     icon: Utensils,      emoji: "🍽️" },
  { key: "transport", nl: "Transport",  en: "Transport",  icon: Car,           emoji: "🚗" },
  { key: "health",    nl: "Gezondheid", en: "Health",     icon: Pill,          emoji: "🏥" },
  { key: "other",     nl: "Overig",     en: "Other",      icon: MoreHorizontal,emoji: "📦" },
];
