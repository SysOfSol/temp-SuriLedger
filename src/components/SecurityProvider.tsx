/**
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  SuriLedger — Security Provider  v1.0                       ║
 * ║                                                              ║
 * ║  • Manages the global locked / unlocked / panic state        ║
 * ║  • Shows the SecurityGateway overlay on every cold start     ║
 * ║  • Blocks ALL children when the engine is locked or panicked ║
 * ╚══════════════════════════════════════════════════════════════╝
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  security,
  SecurityEngine,
  SecurityPanicError,
  AuthError,
  type SecurityState,
} from "@/lib/security";
import { Shield, ShieldAlert, Lock, Eye, EyeOff, RefreshCw } from "lucide-react";

// ─── Context ──────────────────────────────────────────────────────────────────

interface SecurityContextValue {
  /** Current state of the security engine */
  securityState: SecurityState;
  /** Whether the vault has already been initialised (has a verification token) */
  isFirstTime: boolean;
  /** Programmatic lock — useful for session timeouts */
  lock: () => void;
}

const SecurityContext = createContext<SecurityContextValue | null>(null);

export function useSecurityContext(): SecurityContextValue {
  const ctx = useContext(SecurityContext);
  if (!ctx) throw new Error("useSecurityContext must be used inside SecurityProvider");
  return ctx;
}

// ─── SecurityProvider ─────────────────────────────────────────────────────────

interface SecurityProviderProps {
  children: React.ReactNode;
}

/**
 * Wrap your entire application with this provider.
 *
 * @example
 * <SecurityProvider>
 *   <App />
 * </SecurityProvider>
 *
 * The provider renders a SecurityGateway overlay until the user
 * successfully enters their PIN/password. Once unlocked, children
 * are rendered normally.
 */
export function SecurityProvider({ children }: SecurityProviderProps): React.ReactElement {
  const [secState, setSecState] = useState<SecurityState>("locked");
  const [isFirstTime, setIsFirstTime] = useState<boolean>(false);

  // Keep the component in sync with the engine's state
  const syncState = useCallback(() => {
    setSecState(security.state);
  }, []);

  useEffect(() => {
    // Determine if this is first-time setup
    setIsFirstTime(!SecurityEngine.hasExistingVault());
    syncState();
  }, [syncState]);

  const handleUnlockSuccess = useCallback((firstTime: boolean) => {
    setIsFirstTime(firstTime);
    setSecState("unlocked");
  }, []);

  const handlePanic = useCallback(() => {
    setSecState("panic");
  }, []);

  const lock = useCallback(() => {
    security.lock();
    setSecState("locked");
  }, []);

  // ── Render logic ────────────────────────────────────────────────────────

  if (secState === "panic") {
    return (
      <SecurityContext.Provider value={{ securityState: "panic", isFirstTime, lock }}>
        <PanicScreen />
      </SecurityContext.Provider>
    );
  }

  if (secState === "locked") {
    // On plain HTTP (lokale IP) the Web Crypto API is blocked by the browser.
    // Show a dedicated Test Modus screen instead of the normal login form.
    if (typeof window !== "undefined" && !window.isSecureContext) {
      return (
        <SecurityContext.Provider value={{ securityState: "locked", isFirstTime, lock }}>
          <TestModeScreen onUnlock={handleUnlockSuccess} />
        </SecurityContext.Provider>
      );
    }

    return (
      <SecurityContext.Provider value={{ securityState: "locked", isFirstTime, lock }}>
        <SecurityGateway
          isFirstTime={isFirstTime}
          onUnlock={handleUnlockSuccess}
          onPanic={handlePanic}
        />
      </SecurityContext.Provider>
    );
  }

  return (
    <SecurityContext.Provider value={{ securityState: "unlocked", isFirstTime, lock }}>
      {children}
    </SecurityContext.Provider>
  );
}

// ─── SecurityGateway ─────────────────────────────────────────────────────────

interface SecurityGatewayProps {
  isFirstTime: boolean;
  onUnlock: (firstTime: boolean) => void;
  onPanic: () => void;
}

/**
 * The unlock screen shown on every cold start.
 * Handles both first-time PIN creation and subsequent unlock.
 */
function SecurityGateway({ isFirstTime, onUnlock, onPanic }: SecurityGatewayProps) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus the input on mount
  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 100);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return;

    // First-time setup: require password confirmation
    if (isFirstTime) {
      if (password.length < 4) {
        setError("PIN/wachtwoord moet minimaal 4 tekens bevatten.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Wachtwoorden komen niet overeen. Probeer opnieuw.");
        setConfirmPassword("");
        return;
      }
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await security.unlock(password);
      onUnlock(result.firstTime);
    } catch (err) {
      setIsLoading(false);

      if (err instanceof SecurityPanicError) {
        onPanic();
        return;
      }

      const newAttempts = attempts + 1;
      setAttempts(newAttempts);
      setPassword("");

      if (err instanceof AuthError) {
        if (newAttempts >= 5) {
          try {
            security.panic("Too many failed unlock attempts");
          } catch {
            onPanic();
            return;
          }
        }

        const remaining = 5 - newAttempts;
        setError(
          newAttempts >= 3
            ? `Verkeerd wachtwoord. Nog ${remaining} poging${remaining === 1 ? "" : "en"} voor blokkering.`
            : err.message,
        );
      } else {
        setError("Er is een onverwachte fout opgetreden. Probeer het opnieuw.");
      }
      
      inputRef.current?.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background">
      {/* Background gradient */}
      <div
        className="absolute inset-0 opacity-10"
        style={{
          background:
            "radial-gradient(ellipse at 50% 0%, hsl(var(--primary)) 0%, transparent 70%)",
        }}
      />

      <div className="relative w-full max-w-sm px-6">
        {/* Logo / Icon */}
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-primary/20">
            <Shield className="h-8 w-8 text-primary" />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">SuriLedger</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {isFirstTime
                ? "Stel uw beveiligingscode in om te beginnen."
                : "Voer uw wachtwoord in om toegang te krijgen."}
            </p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Password field */}
          <div className="space-y-1.5">
            <label
              htmlFor="security-password"
              className="text-sm font-medium text-foreground"
            >
              {isFirstTime ? "Nieuwe PIN / wachtwoord" : "Wachtwoord"}
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                id="security-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                placeholder={isFirstTime ? "Minimaal 4 tekens" : "Voer uw wachtwoord in"}
                autoComplete={isFirstTime ? "new-password" : "current-password"}
                className={[
                  "w-full rounded-xl border bg-background/60 px-4 py-3 pr-12",
                  "text-base text-foreground placeholder:text-muted-foreground/60",
                  "outline-none ring-offset-background transition",
                  "focus:ring-2 focus:ring-primary focus:ring-offset-2",
                  error ? "border-destructive" : "border-border",
                  isLoading ? "opacity-60 cursor-not-allowed" : "",
                ].join(" ")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Confirm password (first-time only) */}
          {isFirstTime && (
            <div className="space-y-1.5">
              <label
                htmlFor="security-confirm"
                className="text-sm font-medium text-foreground"
              >
                Bevestig wachtwoord
              </label>
              <input
                id="security-confirm"
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isLoading}
                placeholder="Herhaal uw wachtwoord"
                autoComplete="new-password"
                className={[
                  "w-full rounded-xl border bg-background/60 px-4 py-3",
                  "text-base text-foreground placeholder:text-muted-foreground/60",
                  "outline-none ring-offset-background transition",
                  "focus:ring-2 focus:ring-primary focus:ring-offset-2",
                  error ? "border-destructive" : "border-border",
                  isLoading ? "opacity-60 cursor-not-allowed" : "",
                ].join(" ")}
              />
            </div>
          )}

          {/* Error message */}
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          {/* Security note (first-time) */}
          {isFirstTime && !error && (
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 p-3">
              <p className="text-xs text-amber-700 dark:text-amber-400">
                <strong>Belangrijk:</strong> Dit wachtwoord versleutelt al uw financiële data.
                Er is geen hersteloptie — bewaar het veilig.
              </p>
            </div>
          )}

          {/* Submit button */}
          <button
            type="submit"
            disabled={isLoading || !password || (isFirstTime && !confirmPassword)}
            className={[
              "w-full rounded-xl bg-primary px-4 py-3 text-base font-semibold",
              "text-primary-foreground transition",
              "hover:bg-primary/90 active:scale-[0.98]",
              "disabled:cursor-not-allowed disabled:opacity-50",
              "flex items-center justify-center gap-2",
            ].join(" ")}
          >
            {isLoading ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                {isFirstTime ? "Kluis aanmaken…" : "Ontgrendelen…"}
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" />
                {isFirstTime ? "Kluis aanmaken" : "Ontgrendelen"}
              </>
            )}
          </button>
        </form>

        {/* Footer */}
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Uw data is versleuteld met AES-256 · PBKDF2 · 600.000 iteraties
        </p>
      </div>
    </div>
  );
}

// ─── Test Mode Screen ────────────────────────────────────────────────

interface TestModeScreenProps {
  onUnlock: (firstTime: boolean) => void;
}

/**
 * Shown on plain HTTP (lokale IP-toegang) where the Web Crypto API is
 * blocked. Bypasses all cryptography so the app can still be tested.
 */
function TestModeScreen({ onUnlock }: TestModeScreenProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleStart = async () => {
    setIsLoading(true);
    try {
      const result = await security.unlock("bypass");
      onUnlock(result.firstTime);
    } catch {
      // Should not happen in test mode, but reset the loader just in case
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background">
      {/* Background gradient */}
      <div
        className="absolute inset-0 opacity-10"
        style={{
          background:
            "radial-gradient(ellipse at 50% 0%, hsl(var(--primary)) 0%, transparent 70%)",
        }}
      />

      <div className="relative w-full max-w-sm px-6">
        {/* Icon */}
        <div className="mb-8 flex flex-col items-center gap-3">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 ring-1 ring-amber-500/30">
            <Shield className="h-8 w-8 text-amber-500" />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">SuriLedger</h1>
            <p className="mt-1 text-sm text-muted-foreground">Test Modus</p>
          </div>
        </div>

        {/* Warning banner */}
        <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-400 space-y-1">
          <p className="font-semibold">HTTP-verbinding gedetecteerd</p>
          <p className="text-xs leading-relaxed">
            De Web Crypto API (AES-256) is niet beschikbaar via een gewone HTTP-verbinding.
            In Test Modus worden gegevens opgeslagen zonder echte versleuteling.
            Gebruik dit <strong>alleen voor testen</strong> — nooit voor geëncrypteerde productiedata.
          </p>
        </div>

        {/* CTA */}
        <button
          onClick={handleStart}
          disabled={isLoading}
          className={[
            "w-full rounded-xl bg-amber-500 px-4 py-3 text-base font-semibold",
            "text-white transition hover:bg-amber-400 active:scale-[0.98]",
            "disabled:cursor-not-allowed disabled:opacity-50",
            "flex items-center justify-center gap-2",
          ].join(" ")}
        >
          {isLoading ? (
            <><RefreshCw className="h-4 w-4 animate-spin" /> Opstarten…</>
          ) : (
            <><Shield className="h-4 w-4" /> Start in Test Modus</>
          )}
        </button>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Versleuteling actief zodra u verbindt via HTTPS of localhost
        </p>
      </div>
    </div>
  );
}

// ─── Panic Screen ─────────────────────────────────────────────────────────────

/**
 * Shown when the security engine enters panic mode.
 * No data access is possible — only a hard reload can recover.
 */
function PanicScreen() {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-background">
      <div className="max-w-sm px-6 text-center">
        <div className="mb-6 flex justify-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-destructive/10 ring-1 ring-destructive/30">
            <ShieldAlert className="h-8 w-8 text-destructive" />
          </div>
        </div>

        <h1 className="text-xl font-bold text-foreground">Toegang geblokkeerd</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          De beveiligingsengine heeft de applicatie geblokkeerd vanwege een
          authenticatiefout of corrupte sleuteldata. Geen financiële data is
          toegankelijk totdat u de app herstart.
        </p>

        <div className="mt-6 rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-left">
          <p className="text-xs font-mono text-destructive">
            SECURITY PANIC: Too many failed attempts or key corruption detected.
            All in-memory keys have been wiped.
          </p>
        </div>

        <button
          onClick={() => window.location.reload()}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <RefreshCw className="h-4 w-4" />
          App herstarten
        </button>

        <p className="mt-4 text-xs text-muted-foreground">
          Als dit probleem aanhoudt, verwijder de app-data en start opnieuw.
        </p>
      </div>
    </div>
  );
}
