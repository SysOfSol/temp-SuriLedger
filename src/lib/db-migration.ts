/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  SuriLedger — Database Migration  v1.0                      ║
 * ║                                                              ║
 * ║  Migrates existing plain-text IndexedDB data to AES-GCM     ║
 * ║  encrypted records without any data loss.                    ║
 * ║                                                              ║
 * ║  Safe to run multiple times (idempotent).                    ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * USAGE
 * -----
 * Call runMigration() once, after the security engine is unlocked
 * but before useLedger.init() loads any data.
 *
 *   import { runMigration } from '@/lib/db-migration';
 *   const result = await runMigration();
 *   if (result.migratedCount > 0) {
 *     console.log(`Migrated ${result.migratedCount} records`);
 *   }
 */

import { db, encryptRecord, type EncryptedRecord } from "./db";
import { saveEncryptedSettings } from "./db";
import { security } from "./security";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface MigrationResult {
  /** Total number of records that were migrated from plain-text to encrypted */
  migratedCount: number;
  /** Per-table breakdown */
  breakdown: Record<string, number>;
  /** True if settings in localStorage were also migrated */
  settingsMigrated: boolean;
  /** Any non-fatal warnings encountered during migration */
  warnings: string[];
}

// ─── Internal helpers ─────────────────────────────────────────────────────────

type TableName = "accounts" | "transactions" | "receipts" | "debts" | "inventory" | "customers";

const TABLES: TableName[] = [
  "accounts",
  "transactions",
  "receipts",
  "debts",
  "inventory",
  "customers",
];

/**
 * Detect whether a row is already encrypted.
 * An encrypted row has an `_enc` field (a JSON-stringified EncryptedBlob).
 */
function isEncrypted(row: Record<string, unknown>): boolean {
  return (
    typeof row._enc === "string" &&
    row._enc.length > 0
  );
}

/**
 * Encrypt all plain-text rows in a single table.
 * Skips rows that already have `_enc`.
 *
 * @returns number of rows that were encrypted
 */
async function migrateTable(
  tableName: TableName,
  warnings: string[],
): Promise<number> {
  let count = 0;

  try {
    const allRows = await (db as any)[tableName].toArray() as Record<string, unknown>[];

    const plainRows = allRows.filter((r) => !isEncrypted(r));
    if (plainRows.length === 0) return 0;

    console.log(`[Migration] ${tableName}: encrypting ${plainRows.length} plain-text record(s)…`);

    for (const row of plainRows) {
      try {
        // Add sensible defaults for fields that may be missing in legacy records
        if (tableName === "transactions" && !row.paymentMethod) {
          row.paymentMethod = "digital";
        }

        const encrypted: EncryptedRecord = await encryptRecord(
          tableName,
          row,
        );

        // Use put() to overwrite — the shape changes from plain to { id, _enc, …indexFields }
        await (db as any)[tableName].put(encrypted);
        count++;
      } catch (rowErr) {
        const msg = `${tableName}[${row.id}]: ${String(rowErr)}`;
        warnings.push(msg);
        console.warn(`[Migration] Skipped row — ${msg}`);
      }
    }

    console.log(`[Migration] ${tableName}: done (${count} encrypted).`);
  } catch (tableErr) {
    warnings.push(`Table ${tableName}: ${String(tableErr)}`);
    console.error(`[Migration] Table error:`, tableErr);
  }

  return count;
}

/**
 * Migrate localStorage settings from plain-text JSON to encrypted format.
 * Returns true if migration happened.
 */
async function migrateSettings(warnings: string[]): Promise<boolean> {
  const LS_KEY = "suriledger-settings";
  const raw = localStorage.getItem(LS_KEY);
  if (!raw) return false;

  try {
    const parsed = JSON.parse(raw);

    // Check if it already looks encrypted (has iv + ct fields)
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof parsed.iv === "string" &&
      typeof parsed.ct === "string"
    ) {
      return false; // already encrypted
    }

    // It's plain-text settings — encrypt it
    await saveEncryptedSettings(parsed);
    console.log("[Migration] Settings encrypted successfully.");
    return true;
  } catch (err) {
    warnings.push(`Settings migration: ${String(err)}`);
    console.warn("[Migration] Could not migrate settings:", err);
    return false;
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Run the full migration from plain-text to encrypted storage.
 *
 * Prerequisites:
 *  - The security engine must be unlocked (security.isUnlocked === true)
 *  - The database must be open (db instance is available)
 *
 * @throws Error if the security engine is not unlocked
 */
export async function runMigration(): Promise<MigrationResult> {
  if (!security.isUnlocked) {
    throw new Error(
      "Migration requires the security engine to be unlocked first. " +
      "Call security.unlock(password) before runMigration().",
    );
  }

  const warnings: string[] = [];
  const breakdown: Record<string, number> = {};
  let totalMigrated = 0;

  console.log("[Migration] Starting SuriLedger data migration…");

  // Migrate each table
  for (const tableName of TABLES) {
    const count = await migrateTable(tableName, warnings);
    breakdown[tableName] = count;
    totalMigrated += count;
  }

  // Migrate settings
  const settingsMigrated = await migrateSettings(warnings);

  const result: MigrationResult = {
    migratedCount: totalMigrated,
    breakdown,
    settingsMigrated,
    warnings,
  };

  if (totalMigrated > 0 || settingsMigrated) {
    console.log(
      `[Migration] Complete. ${totalMigrated} DB records + ${settingsMigrated ? "settings" : "no settings"} encrypted.`,
      breakdown,
    );
  } else {
    console.log("[Migration] No plain-text data found — database is already encrypted.");
  }

  if (warnings.length > 0) {
    console.warn(`[Migration] ${warnings.length} warning(s):`, warnings);
  }

  return result;
}

/**
 * Check if the database has any plain-text records (not yet migrated).
 * Useful to show a migration progress indicator in the UI.
 */
export async function hasPendingMigration(): Promise<boolean> {
  for (const tableName of TABLES) {
    const rows = await (db as any)[tableName].limit(10).toArray();
    const hasPlain = rows.some((r: Record<string, unknown>) => !isEncrypted(r));
    if (hasPlain) return true;
  }

  const settingsRaw = localStorage.getItem("suriledger-settings");
  if (settingsRaw) {
    try {
      const parsed = JSON.parse(settingsRaw);
      if (parsed && typeof parsed.iv !== "string") return true; // plain-text settings
    } catch {
      // Ignore parse errors
    }
  }

  return false;
}

/**
 * Verify migration integrity: attempt to decrypt the first record of each table
 * and confirm the decrypted data is structurally sound.
 *
 * @returns true if all verifications pass
 */
export async function verifyMigration(): Promise<boolean> {
  if (!security.isUnlocked) return false;

  for (const tableName of TABLES) {
    try {
      const rows = await (db as any)[tableName].limit(1).toArray();
      if (rows.length === 0) continue;

      const row = rows[0] as EncryptedRecord;
      if (!isEncrypted(row)) return false; // still plain-text

      // Try to decrypt — this will throw if the key is wrong or data is corrupt
      const { decryptRecord } = await import("./db");
      const decrypted = await decryptRecord(tableName, row);

      if (!decrypted || typeof decrypted !== "object") return false;
    } catch {
      return false;
    }
  }

  return true;
}
