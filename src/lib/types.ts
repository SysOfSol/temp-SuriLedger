export type Tier = "free" | "plus" | "growth" | "corporate";
export type Locale = "nl" | "en";
export type Currency = "SRD" | "USD" | "EUR";
export type AccountKind = "cash" | "bank" | "savings" | "wallet";
export type TxType = "income" | "expense" | "transfer";
export type SyncStatus = "synced" | "pending" | "error";

export type ProfileType = "PERSONAL" | "BUSINESS";
export type DebtType = "LENT" | "BORROWED";
export type RateLockMode = "FIXED_AT_START" | "FLOATING_CURRENT_RATE";
export type PaymentMethod = "cash" | "digital";

// ─── Business Sector ────────────────────────────────────────────────────────
export type BusinessSector = "retail" | "services" | "construction" | "transport" | "hospitality";

// ─── VAT Rates (Suriname BTW Wet S.B. 2023 no. 126) ─────────────────────────
export type VatRate = 0 | 5 | 10 | 25;

// ─── Category Keys ───────────────────────────────────────────────────────────
// Personal
export type PersonalCategoryKey =
  | "ebs"
  | "telesur"
  | "bus"
  | "groceries"
  | "rent"
  | "salary"
  | "freelance"
  | "dining"
  | "transport"
  | "health"
  | "other";

// Business — shared
export type BusinessCategoryKeyShared =
  | "salary"
  | "rent"
  | "other"
  | "retainer"
  | "consulting"
  | "material";

// Business — sector-specific
export type RetailCategoryKey =
  | "customs_clearance"
  | "packaging"
  | "driver_allowance"
  | "spoilage"
  | "consignment_sales"
  | "forex_gain";

export type ServicesCategoryKey =
  | "saas_subscriptions"
  | "international_banking"
  | "representation"
  | "remittance_income"
  | "retainer";

export type ConstructionCategoryKey =
  | "day_laborers"
  | "permits"
  | "ppe"
  | "heavy_transport"
  | "material_advance"
  | "regie_work";

export type TransportCategoryKey =
  | "fuel"
  | "tire_maintenance"
  | "police_fines"
  | "backhaul_income"
  | "storage_income";

export type HospitalityCategoryKey =
  | "gas_ogane"
  | "ice_water"
  | "sab_license"
  | "blackout_spoilage"
  | "service_charge"
  | "room_rental";

export type CategoryKey =
  | PersonalCategoryKey
  | BusinessCategoryKeyShared
  | RetailCategoryKey
  | ServicesCategoryKey
  | ConstructionCategoryKey
  | TransportCategoryKey
  | HospitalityCategoryKey;

// ─── Core Interfaces ─────────────────────────────────────────────────────────

export interface SyncMetadata {
  serverId?: string;
  lastModified: string; // ISO
  syncStatus: SyncStatus;
}

export interface Account extends SyncMetadata {
  id: string;
  name: string;
  kind: AccountKind;
  currency: Currency;
  openingBalance: number;
  isBusiness?: boolean;
}

// ─── Transaction (extended with immutable-ledger fields) ──────────────────────

export interface Transaction extends SyncMetadata {
  id: string;
  date: string; // ISO
  type: TxType;
  amount: number;
  quantity?: number;
  currency: Currency;
  exchangeRate: number;
  accountId?: string;
  toAccountId?: string;
  category: CategoryKey;
  note?: string;
  vatRate?: VatRate;
  receiptId?: string;
  paymentMethod: PaymentMethod;
  isBusiness: boolean;
  productId?: string;
  customerId?: string;

  // ── Immutable Ledger extensions ───────────────────────────────────────────
  /**
   * True when this transaction has been voided via voidTransaction().
   * The record is NEVER deleted — it is permanently marked as void
   * and excluded from all balance calculations.
   */
  _voided?: boolean;

  /**
   * Human-readable reason for voiding.
   * Set by voidTransaction(id, reason).
   */
  voidReason?: string;

  /**
   * For reversal entries created by voidTransaction():
   * the ID of the original transaction being reversed.
   */
  reversalOf?: string;
}

export interface Receipt extends SyncMetadata {
  id: string;
  createdAt: string;
  vendor: string;
  total: number;
  currency: Currency;
  vatRate: VatRate;
  category: CategoryKey;
  imageDataUrl?: string;
  linkedTransactionId?: string;
}

export interface Debt extends SyncMetadata {
  id: string;
  contactName: string;
  contactWhatsApp?: string;
  type: DebtType;
  initialAmount: number;
  initialCurrency: Currency;
  rateLockMode: RateLockMode;
  initialExchangeRate: number;
  remainingAmount: number;
  createdAt: string;
  dueDate?: string;
  notes?: string;
}

export interface InventoryItem extends SyncMetadata {
  id: string;
  name: string;
  type: "product" | "service";
  price: number;
  costPrice: number;
  currency: Currency;
  isStockable: boolean;
  stockCount: number;
  soldCount: number;
  minStockThreshold: number;
}

// ─── CRM Light: Customer ──────────────────────────────────────────────────────
export interface Customer extends SyncMetadata {
  id: string;
  name: string;
  whatsApp?: string;
  email?: string;
  sector?: BusinessSector;
  notes?: string;
  createdAt: string;
  totalSpend?: number;
}

// ─── Settings ────────────────────────────────────────────────────────────────
export interface Settings {
  tier: Tier;
  profileType: ProfileType;
  locale: Locale;
  usdRate: number;
  eurRate: number;
  cbvsRateUSD?: number;
  cbvsRateEUR?: number;
  dsbRateUSD?: number;
  dsbRateEUR?: number;
  parallelRateMode: boolean;
  customRateOffsetPercentage: number;
  manualParallelRate: number;
  manualParallelRateEUR?: number;
  rateSourcePreference: "CBVS" | "DSB" | "MANUAL";
  lastSync?: string;
  lastRatesUpdate?: string;
  ratesSource?: string;
  userId?: string;
  hasCompletedOnboarding?: boolean;
  masterMode?: boolean;
  isBusinessMode?: boolean;
  hasSetBusinessBalance?: boolean;
  businessLayoutMode?: "grid" | "radial";
  businessSector?: BusinessSector;
  taxFreeThreshold?: number;
  vatRegistered?: boolean;
  businessName?: string;
  cashAccountId?: string;
  bankAccountId?: string;
  theme?: "default" | "caribbean" | "minimalist" | "wealth";
}

// ─── Security types ───────────────────────────────────────────────────────────

/**
 * Re-export from security.ts for convenience — consumers can import
 * SecurityState from types.ts instead of the security module.
 */
export type { SecurityState } from "./security";

/**
 * OAuth2 token shape stored in the secure_vault.
 * Only the plaintext metadata is typed here — the actual token value
 * is always encrypted before it reaches IndexedDB.
 */
export interface OAuthTokenMeta {
  accessToken: string;
  refreshToken?: string;
  tokenType: string;
  expiresIn?: number;     // seconds
  scope?: string;
  bankProvider: string;   // e.g. "DSB", "RBTT", "Finabank"
}

/**
 * Result of a bank API connection attempt.
 */
export interface BankConnectionResult {
  success: boolean;
  provider: string;
  vaultId: string;       // key used in secure_vault
  expiresAt?: string;    // ISO
  error?: string;
}
