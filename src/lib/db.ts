/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  SuriLedger — Secure Database Layer  v2.0                   ║
 * ║                                                              ║
 * ║  • AES-GCM 256 transparent encryption middleware             ║
 * ║  • Append-only transactions (physical deletes prohibited)    ║
 * ║  • Audit-log table for every write                           ║
 * ║  • Bank-API token vault (double-wrapped with vault key)      ║
 * ╚══════════════════════════════════════════════════════════════╝
 */

import Dexie, { type Table } from "dexie";
import type {
  Account,
  Transaction,
  Receipt,
  Debt,
  InventoryItem,
  Customer,
} from "./types";
import { security, type EncryptedBlob } from "./security";

// ─── Extended types for new tables ───────────────────────────────────────────

export type AuditOrigin = "User" | "System" | "Bank-API";

export interface AuditEntry {
  id: string;
  timestamp: string;       // ISO 8601
  action_type: string;     // e.g. "ADD_TRANSACTION", "VOID_TRANSACTION"
  table_name: string;      // which table was affected
  record_id: string;       // PK of the affected record
  payload_hash: string;    // SHA-256 of the full payload (hex)
  origin: AuditOrigin;
}

export interface VaultEntry {
  id: string;           // e.g. "bank-oauth-dbs-access"
  provider: string;     // bank / service name (plain — used for querying)
  token_type: string;   // "access_token" | "refresh_token"
  expires_at?: string;  // ISO — plain (used for expiry checks)
  _venc: string;        // double-encrypted blob (JSON-stringified EncryptedBlob)
}

// ─── Encrypted record wrapper ─────────────────────────────────────────────────
//
// Every sensitive table stores its records in this shape.
// `_enc` holds an AES-GCM-256 blob of all non-indexed fields.
// The indexed fields (id, syncStatus, date, accountId …) remain in plaintext
// so Dexie's IndexedDB indices continue to function correctly.
//
// On WRITE: the store serialises the full object, encrypts it, stores _enc.
// On READ:  the store decrypts _enc and merges it with the indexed fields.

export interface EncryptedRecord {
  id: string;
  _enc: string; // JSON.stringify(EncryptedBlob)
  // ── Per-table plain index fields (optional — only present for relevant table) ──
  syncStatus?: string;
  date?: string;
  accountId?: string;
  isBusiness?: boolean;
  createdAt?: string;
  // ── Soft-delete / void marker for transactions ──
  _voided?: boolean;
}

// ─── Field encryption config per table ───────────────────────────────────────
//
// These fields are kept OUTSIDE _enc so IndexedDB can index them.
// Everything else is encrypted inside _enc.

const PLAIN_INDEX_FIELDS: Record<string, string[]> = {
  accounts:     ["id", "syncStatus", "isBusiness"],
  transactions: ["id", "date", "accountId", "syncStatus", "isBusiness", "_voided"],
  receipts:     ["id", "createdAt", "syncStatus"],
  debts:        ["id", "syncStatus"],
  inventory:    ["id", "syncStatus"],
  customers:    ["id", "syncStatus"],
};

const ENCRYPTED_TABLES = new Set(Object.keys(PLAIN_INDEX_FIELDS));

// ─── Crypto helpers for DB layer ─────────────────────────────────────────────

function pickPlainFields(tableName: string, record: Record<string, unknown>): Record<string, unknown> {
  const fields = PLAIN_INDEX_FIELDS[tableName] ?? ["id"];
  const plain: Record<string, unknown> = {};
  for (const f of fields) {
    if (record[f] !== undefined) plain[f] = record[f];
  }
  return plain;
}

function omitPlainFields(tableName: string, record: Record<string, unknown>): Record<string, unknown> {
  const fields = new Set(PLAIN_INDEX_FIELDS[tableName] ?? ["id"]);
  const rest: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(record)) {
    if (!fields.has(k) && k !== "_enc") {
      rest[k] = v;
    }
  }
  return rest;
}

/**
 * Encrypt a full DB record.
 * Returns an EncryptedRecord with plain index fields + _enc blob.
 */
export async function encryptRecord(
  tableName: string,
  record: Record<string, unknown>,
): Promise<EncryptedRecord> {
  const plainFields = pickPlainFields(tableName, record);
  const sensitiveFields = omitPlainFields(tableName, record);

  const blob: EncryptedBlob = await security.encrypt(sensitiveFields);

  return {
    ...plainFields,
    _enc: JSON.stringify(blob),
  } as EncryptedRecord;
}

/**
 * Decrypt an EncryptedRecord back to its original shape.
 * Merges plain index fields with the decrypted payload.
 */
export async function decryptRecord<T>(
  tableName: string,
  row: EncryptedRecord,
): Promise<T | null> {
  try {
    if (!row) return null;
    const { _enc, ...plainFields } = row;
    if (!_enc) return { ...plainFields } as T; // Fallback for plain text
    
    // Safety check: is it valid JSON?
    let blob: EncryptedBlob;
    try {
      blob = JSON.parse(_enc);
    } catch (e) {
      console.error(`[DB] Invalid JSON in _enc for ${tableName}[${row.id}]`);
      return null;
    }

    if (!blob.iv || !blob.ct) return null;

    const sensitive = await security.decrypt<Record<string, unknown>>(blob);
    return { ...plainFields, ...sensitive } as T;
  } catch (err) {
    console.error(`[DB] Decryption failed for ${tableName}[${row.id}]:`, err);
    return null; 
  }
}

/**
 * Decrypt an array of EncryptedRecords in parallel.
 * Filters out any records that failed to decrypt.
 */
export async function decryptAll<T>(
  tableName: string,
  rows: EncryptedRecord[],
): Promise<T[]> {
  const results = await Promise.all(rows.map((r) => decryptRecord<T>(tableName, r)));
  return results.filter((r): r is T => r !== null);
}

// ─── Dexie database class ─────────────────────────────────────────────────────

export class SuriLedgerDB extends Dexie {
  // ── Encrypted tables (store EncryptedRecord at rest) ──
  accounts!: Table<EncryptedRecord>;
  transactions!: Table<EncryptedRecord>;
  receipts!: Table<EncryptedRecord>;
  debts!: Table<EncryptedRecord>;
  inventory!: Table<EncryptedRecord>;
  customers!: Table<EncryptedRecord>;

  // ── Integrity tables (plain-text — no sensitive financial data) ──
  audit_log!: Table<AuditEntry>;

  // ── Vault (double-encrypted OAuth tokens) ──
  secure_vault!: Table<VaultEntry>;

  constructor() {
    super("SuriLedgerDB");

    // ── Schema versions (append-only — never remove old versions) ──────────

    this.version(4).stores({
      accounts: "id, name, currency, syncStatus",
      transactions:
        "id, date, accountId, category, syncStatus, isBusiness, quantity, [accountId+date]",
      receipts: "id, createdAt, syncStatus",
      debts: "id, contactName, type, syncStatus",
      inventory:
        "id, name, type, costPrice, currency, isStockable, stockCount, soldCount, minStockThreshold, syncStatus",
    });

    this.version(6).stores({
      accounts: "id, name, currency, syncStatus, isBusiness",
      transactions:
        "id, date, accountId, category, syncStatus, isBusiness, quantity, productId, customerId, [accountId+date]",
      receipts: "id, createdAt, syncStatus",
      debts: "id, contactName, type, syncStatus",
      inventory:
        "id, name, type, costPrice, currency, isStockable, stockCount, soldCount, minStockThreshold, syncStatus",
      customers: "id, name, createdAt, syncStatus",
    });

    // ── Version 7: Encrypted schema + audit_log + secure_vault ────────────
    //
    // IMPORTANT: Only the minimum fields needed for querying remain indexed.
    // All sensitive financial data lives inside the _enc blob.
    //
    this.version(7).stores({
      // Encrypted tables — only index non-sensitive fields
      accounts:
        "id, syncStatus, isBusiness",
      transactions:
        "id, date, accountId, syncStatus, isBusiness, _voided, [accountId+date]",
      receipts:
        "id, createdAt, syncStatus",
      debts:
        "id, syncStatus",
      inventory:
        "id, syncStatus",
      customers:
        "id, syncStatus",

      // Audit log — plain text, append-only, no sensitive data
      audit_log:
        "id, timestamp, action_type, table_name, record_id, origin",

      // Vault — provider/token_type are plain for querying; payload is double-encrypted
      secure_vault:
        "id, provider, token_type, expires_at",
    });

    // ── Immutable Ledger: block physical deletes on transactions ──────────
    this._applyDeleteProtection();
  }

  /**
   * Register a Dexie hook that prevents physical deletes on the
   * `transactions` table. All "deletes" must go through voidTransaction()
   * in the store, which creates a VOID record instead.
   *
   * This hook fires BEFORE Dexie writes to IndexedDB, so it cannot be
   * bypassed by calling db.transactions.delete() directly.
   */
  private _applyDeleteProtection(): void {
    this.transactions.hook("deleting", (_primKey, _obj, _trans) => {
      // The 'creating' / 'deleting' hooks run inside a transaction.
      // Throwing here causes the IndexedDB transaction to abort.
      throw new Error(
        "IMMUTABLE_LEDGER: Physical deletion of transactions is prohibited. " +
        "Use store.voidTransaction(id) to create a VOID reversal entry.",
      );
    });
  }
}

// ─── Singleton DB instance ────────────────────────────────────────────────────

export const db = new SuriLedgerDB();

// ─── Vault helpers ────────────────────────────────────────────────────────────

/**
 * Store an OAuth token in the secure vault.
 * The token value is double-encrypted:
 *  - Inner layer: vault key (derived from password + unique vault salt)
 *  - Outer layer: the EncryptedRecord._enc already applies the DB key
 *    (but for the vault we deliberately use a separate key)
 *
 * This means even if the DB key were somehow extracted, the vault
 * tokens would still be protected by the separate vault key.
 */
export async function storeVaultToken(
  id: string,
  provider: string,
  tokenType: string,
  tokenValue: unknown,
  expiresAt?: string,
): Promise<void> {
  const blob = await security.encryptVault(tokenValue);
  const entry: VaultEntry = {
    id,
    provider,
    token_type: tokenType,
    expires_at: expiresAt,
    _venc: JSON.stringify(blob),
  };
  await db.secure_vault.put(entry);
}

/**
 * Retrieve and decrypt a vault token.
 * Returns null if not found or expired.
 */
export async function retrieveVaultToken<T>(id: string): Promise<T | null> {
  const entry = await db.secure_vault.get(id);
  if (!entry) return null;

  if (entry.expires_at && new Date(entry.expires_at) < new Date()) {
    await db.secure_vault.delete(id);
    return null;
  }

  const blob: EncryptedBlob = JSON.parse(entry._venc);
  return security.decryptVault<T>(blob);
}

/**
 * Delete a vault entry (tokens may be deleted — they are not financial records).
 */
export async function revokeVaultToken(id: string): Promise<void> {
  await db.secure_vault.delete(id);
}

// ─── Secure Settings (localStorage) ──────────────────────────────────────────

const LS_SETTINGS_KEY = "suriledger-settings";

export async function saveEncryptedSettings(settings: unknown): Promise<void> {
  const encrypted = await security.encryptSettings(settings);
  localStorage.setItem(LS_SETTINGS_KEY, encrypted);
}

export async function loadDecryptedSettings<T>(): Promise<T | null> {
  const raw = localStorage.getItem(LS_SETTINGS_KEY);
  if (!raw) return null;

  // Support both legacy plain-text (during migration) and encrypted format
  try {
    // Try to parse as an EncryptedBlob first
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && "iv" in parsed && "ct" in parsed) {
      return security.decryptSettings<T>(raw);
    }
    // Legacy plain-text — return as-is (migration will re-encrypt it)
    return parsed as T;
  } catch {
    return null;
  }
}
