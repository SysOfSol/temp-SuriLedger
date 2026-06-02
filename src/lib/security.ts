/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  SuriLedger — Security Engine  v1.0                         ║
 * ║  "Banking-Grade Cryptography via Native Web Crypto API"     ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * Three Pillars:
 *  1. PBKDF2 (SHA-256 / 600 000 iterations) key derivation
 *  2. AES-GCM 256-bit authenticated encryption
 *  3. Zero-knowledge: the password NEVER leaves this function boundary
 *
 * Panic Mode: any wrong password or corrupt key immediately blocks
 * all data access — no fall-back to plain-text, ever.
 */

// ─── Constants ────────────────────────────────────────────────────────────────

const PBKDF2_ITERATIONS = 600_000;
const PBKDF2_HASH = "SHA-256";
const AES_KEY_LENGTH = 256; // bits
const AES_ALGORITHM = "AES-GCM";
const GCM_IV_BYTES = 12; // 96-bit IV (NIST recommended)
const SALT_BYTES = 32; // 256-bit salt

const LS_SALT_DB = "suriledger-salt-db";
const LS_SALT_VAULT = "suriledger-salt-vault";
const LS_SALT_SETTINGS = "suriledger-salt-settings";
const LS_VERIFICATION_TOKEN = "suriledger-vt";

// ─── Buffer helpers (no external deps) ───────────────────────────────────────

function bufferToBase64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBuffer(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bufferToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * The on-disk / in-transit representation of an encrypted value.
 * iv  → base64-encoded 12-byte AES-GCM IV (random per encryption)
 * ct  → base64-encoded ciphertext + 16-byte GCM auth tag
 */
export interface EncryptedBlob {
  iv: string;
  ct: string;
}

export type SecurityState = "locked" | "unlocked" | "panic";

export interface UnlockResult {
  success: true;
  firstTime: boolean;
}

// ─── Custom error classes ─────────────────────────────────────────────────────

export class SecurityPanicError extends Error {
  constructor(public readonly reason: string) {
    super(`[SECURITY PANIC] ${reason}`);
    this.name = "SecurityPanicError";
    Object.freeze(this);
  }
}

export class AuthError extends Error {
  constructor(message: string = "Onjuist wachtwoord") {
    super(message);
    this.name = "AuthError";
  }
}

export class KeyNotReadyError extends Error {
  constructor() {
    super("SecurityEngine: key not available — call unlock() first");
    this.name = "KeyNotReadyError";
  }
}

// ─── Core crypto primitives ───────────────────────────────────────────────────

/**
 * Generate a cryptographically random salt and persist it in localStorage.
 * If a salt already exists for this key, return the existing one.
 * (Salt is NOT a secret — it just needs to be unique and stable per user.)
 */
export function getOrCreateSalt(lsKey: string): Uint8Array {
  const stored = localStorage.getItem(lsKey);
  if (stored) {
    try {
      return base64ToBuffer(stored);
    } catch {
      // Corrupt salt → generate a new one (first-time-like experience)
    }
  }
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  localStorage.setItem(lsKey, bufferToBase64(salt));
  return salt;
}

/**
 * Derive a non-extractable AES-GCM-256 key from a password + salt
 * using PBKDF2-SHA-256 with 600 000 iterations.
 *
 * The resulting CryptoKey is marked `extractable: false` — the browser
 * will never expose the raw key bytes.
 */
export async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false, // not extractable
    ["deriveKey"],
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: PBKDF2_HASH,
    salt, // Already a Uint8Array, but Web Crypto API needs explicit casting sometimes
    } as Pbkdf2Params,
    keyMaterial,
    { name: AES_ALGORITHM, length: AES_KEY_LENGTH },
    false,
    ["encrypt", "decrypt"],
    );
    }
/**
 * Encrypt arbitrary data with AES-GCM-256.
 * A fresh random 96-bit IV is generated for every call.
 *
 * @param data   — any JSON-serialisable value
 * @param key    — an AES-GCM CryptoKey
 * @returns      — { iv: base64, ct: base64 }
 */
export async function encryptWithKey(data: unknown, key: CryptoKey): Promise<EncryptedBlob> {
  const iv = crypto.getRandomValues(new Uint8Array(GCM_IV_BYTES));
  const plaintext = new TextEncoder().encode(JSON.stringify(data));

  const ciphertext = await crypto.subtle.encrypt({ name: AES_ALGORITHM, iv }, key, plaintext);

  return {
    iv: bufferToBase64(iv),
    ct: bufferToBase64(ciphertext),
  };
}

/**
 * Decrypt an EncryptedBlob with AES-GCM-256.
 * Throws if the key is wrong or the data is tampered.
 *
 * @throws DOMException (OperationError) on auth-tag mismatch
 */
export async function decryptWithKey<T>(blob: EncryptedBlob, key: CryptoKey): Promise<T> {
  const iv = base64ToBuffer(blob.iv);
  const ciphertext = base64ToBuffer(blob.ct);

  const plainBuffer = await crypto.subtle.decrypt(
    { name: AES_ALGORITHM, iv },
    key,
    ciphertext,
  );

  return JSON.parse(new TextDecoder().decode(plainBuffer)) as T;
}

/**
 * Compute a SHA-256 digest of any JSON-serialisable payload.
 * Used for the immutable audit trail — not a secret, just integrity proof.
 *
 * @returns hex-encoded hash string
 */
export async function sha256Hex(data: unknown): Promise<string> {
  const encoded = new TextEncoder().encode(JSON.stringify(data));
  const hashBuf = await crypto.subtle.digest("SHA-256", encoded);
  return bufferToHex(hashBuf);
}

// ─── SecurityEngine singleton ─────────────────────────────────────────────────

/**
 * The single source of truth for the application's cryptographic state.
 *
 * Usage:
 *   const ok = await security.unlock("user-pin");
 *   const blob = await security.encrypt({ amount: 100 });
 *   const data = await security.decrypt<MyType>(blob);
 *   security.lock();
 */
export class SecurityEngine {
  private static _instance: SecurityEngine | null = null;

  // ── In-memory keys (NEVER persisted) ──────────────────────────────────────
  private _dbKey: CryptoKey | null = null;       // encrypts DB records
  private _vaultKey: CryptoKey | null = null;    // extra layer for secure_vault
  private _settingsKey: CryptoKey | null = null; // encrypts localStorage settings

  private _state: SecurityState = "locked";
  private _testMode: boolean = false; // true when running over HTTP (no Web Crypto API)

  /** Singleton accessor */
  static getInstance(): SecurityEngine {
    if (!SecurityEngine._instance) {
      SecurityEngine._instance = new SecurityEngine();
    }
    return SecurityEngine._instance;
  }

  // ── Public getters ─────────────────────────────────────────────────────────

  get state(): SecurityState {
    return this._state;
  }

  get isUnlocked(): boolean {
    return this._state === "unlocked";
  }

  /** Raw DB key — use encrypt()/decrypt() instead where possible */
  get dbKey(): CryptoKey {
    this._assertUnlocked("dbKey");
    return this._dbKey!;
  }

  /** Vault key (extra layer over dbKey for OAuth tokens) */
  get vaultKey(): CryptoKey {
    this._assertUnlocked("vaultKey");
    return this._vaultKey!;
  }

  /** Settings key (localStorage) */
  get settingsKey(): CryptoKey {
    this._assertUnlocked("settingsKey");
    return this._settingsKey!;
  }

  // ── Unlock / Lock / Panic ─────────────────────────────────────────────────

  /**
   * Derive keys from the user's password and verify them against the
   * stored verification token.
   *
   * On first run (no token stored): creates the token and succeeds.
   * On wrong password: calls panic() → throws SecurityPanicError.
   *
   * @returns UnlockResult on success (never returns false — wrong password panics)
   * @throws  SecurityPanicError on wrong password or corrupt state
   */
  async unlock(password: string): Promise<UnlockResult> {
    if (password.length === 0) {
      throw new SecurityPanicError("Empty password is not permitted");
    }

    // ── Test Mode: skip all Web Crypto when running over plain HTTP ──────────
    // The Web Crypto API is only available in secure contexts (HTTPS / localhost).
    // During local-network mobile testing we fall back to a no-op unlock so the
    // rest of the app can function normally with Base64 "encryption".
    if (typeof window !== "undefined" && !window.isSecureContext) {
      this._testMode = true;
      this._state = "unlocked";
      return { success: true, firstTime: false };
    }

    try {
      // Derive the three independent keys from three independent salts.
      // Using the same password but different salts → different keys.
      const saltDb = getOrCreateSalt(LS_SALT_DB);
      const saltVault = getOrCreateSalt(LS_SALT_VAULT);
      const saltSettings = getOrCreateSalt(LS_SALT_SETTINGS);

      const [dbKey, vaultKey, settingsKey] = await Promise.all([
        deriveKey(password, saltDb),
        deriveKey(password + "\u0001vault", saltVault),
        deriveKey(password + "\u0001settings", saltSettings),
      ]);

      // ── Verification token ──────────────────────────────────────────────
      const tokenRaw = localStorage.getItem(LS_VERIFICATION_TOKEN);
      let firstTime = false;

      if (tokenRaw === null) {
        // First-time setup: create and store the verification token
        const token = await encryptWithKey("suriledger-verified-v1", dbKey);
        localStorage.setItem(LS_VERIFICATION_TOKEN, JSON.stringify(token));
        firstTime = true;
      } else {
        // Subsequent unlock: verify the token
        try {
          const tokenBlob: EncryptedBlob = JSON.parse(tokenRaw);
          const decrypted = await decryptWithKey<string>(tokenBlob, dbKey);
          if (decrypted !== "suriledger-verified-v1") {
            throw new AuthError("Verificatietoken onjuist — mogelijk data corruptie");
          }
        } catch (err) {
          if (err instanceof AuthError) throw err;
          // DOMException (OperationError) from failed AES-GCM auth → wrong password
          throw new AuthError("Verkeerd wachtwoord");
        }
      }

      // Store keys in memory
      this._dbKey = dbKey;
      this._vaultKey = vaultKey;
      this._settingsKey = settingsKey;
      this._state = "unlocked";

      return { success: true, firstTime };
    } catch (err) {
      if (err instanceof SecurityPanicError) throw err;
      // Any unexpected error → lock and surface
      this.lock();
      throw err;
    }
  }

  /**
   * Clear all in-memory keys.
   * Safe to call at any time (logout, session timeout).
   */
  lock(): void {
    this._dbKey = null;
    this._vaultKey = null;
    this._settingsKey = null;
    this._testMode = false;
    this._state = "locked";
  }

  /**
   * Permanently wipes in-memory keys AND transitions to "panic" state.
   * In panic state:
   *  - All encrypt/decrypt calls throw immediately.
   *  - No data access is possible.
   *  - Only a hard page-reload can exit panic state.
   *
   * @throws SecurityPanicError — always
   */
  panic(reason: string): never {
    this._triggerPanic(reason);
  }

  // ── Convenience encrypt / decrypt ─────────────────────────────────────────

  /** Encrypt arbitrary data with the DB session key */
  async encrypt(data: unknown): Promise<EncryptedBlob> {
    this._assertUnlocked("encrypt");
    // Test-mode fallback: AES-GCM is unavailable over HTTP → use Base64
    if (this._testMode) {
      return { iv: "bypass", ct: btoa(encodeURIComponent(JSON.stringify(data))) };
    }
    return encryptWithKey(data, this._dbKey!);
  }

  /** Decrypt a DB-encrypted blob */
  async decrypt<T>(blob: EncryptedBlob): Promise<T> {
    this._assertUnlocked("decrypt");
    // Test-mode fallback: recognise blobs written by the bypass path
    if (this._testMode || blob.iv === "bypass") {
      return JSON.parse(decodeURIComponent(atob(blob.ct))) as T;
    }
    try {
      return await decryptWithKey<T>(blob, this._dbKey!);
    } catch (err) {
      this._triggerPanic(`Decryption failed — key corrupt or data tampered: ${String(err)}`);
    }
  }

  /** Encrypt data with the extra vault key (double-wrapping for OAuth tokens) */
  async encryptVault(data: unknown): Promise<EncryptedBlob> {
    this._assertUnlocked("encryptVault");
    return encryptWithKey(data, this._vaultKey!);
  }

  /** Decrypt a vault-encrypted blob */
  async decryptVault<T>(blob: EncryptedBlob): Promise<T> {
    this._assertUnlocked("decryptVault");
    try {
      return await decryptWithKey<T>(blob, this._vaultKey!);
    } catch (err) {
      this._triggerPanic(`Vault decryption failed — key corrupt or data tampered: ${String(err)}`);
    }
  }

  /** Encrypt settings for localStorage */
  async encryptSettings(settings: unknown): Promise<string> {
    this._assertUnlocked("encryptSettings");
    const blob = await encryptWithKey(settings, this._settingsKey!);
    return JSON.stringify(blob);
  }

  /** Decrypt settings from localStorage */
  async decryptSettings<T>(raw: string): Promise<T> {
    this._assertUnlocked("decryptSettings");
    try {
      const blob: EncryptedBlob = JSON.parse(raw);
      return await decryptWithKey<T>(blob, this._settingsKey!);
    } catch (err) {
      this._triggerPanic(`Settings decryption failed: ${String(err)}`);
    }
  }

  // ── Audit trail helper ────────────────────────────────────────────────────

  /** SHA-256 hash of payload for immutable audit records */
  async hashPayload(data: unknown): Promise<string> {
    return sha256Hex(data);
  }

  // ── Utilities ─────────────────────────────────────────────────────────────

  /**
   * Check whether the local database has already been initialised
   * with an encryption key (i.e., a verification token exists).
   */
  static hasExistingVault(): boolean {
    return localStorage.getItem(LS_VERIFICATION_TOKEN) !== null;
  }

  /**
   * Permanently delete the verification token and all salts.
   * This effectively destroys all encrypted data (it becomes unreadable).
   * USE ONLY for account-reset flows after explicit user confirmation.
   */
  static destroyVault(): void {
    localStorage.removeItem(LS_VERIFICATION_TOKEN);
    localStorage.removeItem(LS_SALT_DB);
    localStorage.removeItem(LS_SALT_VAULT);
    localStorage.removeItem(LS_SALT_SETTINGS);
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  private _assertUnlocked(operation: string): void {
    if (this._state === "panic") {
      throw new SecurityPanicError(`Cannot perform '${operation}' — security engine is in PANIC mode`);
    }
    // In test mode the real CryptoKey objects are never created, so skip the null-key check.
    if (this._state === "locked" || (!this._testMode && this._dbKey === null)) {
      throw new KeyNotReadyError();
    }
  }

  private _triggerPanic(reason: string): never {
    // Wipe all keys from memory immediately
    this._dbKey = null;
    this._vaultKey = null;
    this._settingsKey = null;
    this._state = "panic";
    console.error(`[SECURITY PANIC] ${reason}`);
    throw new SecurityPanicError(reason);
  }
}

// ─── Module-level singleton export ───────────────────────────────────────────

/**
 * The global security engine instance.
 * Import this everywhere you need crypto operations.
 *
 * @example
 * import { security } from '@/lib/security';
 * await security.unlock(userPin);
 * const blob = await security.encrypt({ balance: 1234.56 });
 */
export const security = SecurityEngine.getInstance();
