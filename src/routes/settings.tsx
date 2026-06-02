import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Sparkles, ArrowRightLeft, Briefcase, User, Lock, Shield, FileText, Zap } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { AppShell } from "@/components/AppShell";
import { useT } from "@/lib/i18n";
import { useLedger } from "@/lib/store";
import { useSecurityContext } from "@/components/SecurityProvider";
import type { Tier, Locale, Currency } from "@/lib/types";
import { UpgradeModal } from "@/components/UpgradeModal";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/settings")({ component: SettingsPage });

function SettingsPage() {
  const t = useT();
  const { settings, updateSettings, resetAll, importData, accounts, transactions, receipts, addAccount } = useLedger();
  const { lock } = useSecurityContext();
  const fileRef = useRef<HTMLInputElement>(null);
  const clickCount = useRef(0);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [showBusinessDialog, setShowBusinessDialog] = useState(false);
  const [showAuditLog, setShowAuditLog] = useState(false);
  const [auditEntries, setAuditEntries] = useState<any[]>([]);

  const [businessBalance, setBusinessBalance] = useState("0");
  const [businessCurrency, setBusinessCurrency] = useState<Currency>("SRD");

  const confirmBusinessMode = () => {
    if (!settings.isBusinessMode && !settings.hasSetBusinessBalance) {
      const bal = parseFloat(businessBalance) || 0;
      addAccount({ name: "Zakelijk Saldo", kind: "bank", currency: businessCurrency, openingBalance: bal, isBusiness: true });
      updateSettings({ isBusinessMode: true, hasSetBusinessBalance: true, profileType: "BUSINESS" });
    } else {
      updateSettings({ isBusinessMode: !settings.isBusinessMode, profileType: !settings.isBusinessMode ? "BUSINESS" : "PERSONAL" });
    }
    setShowBusinessDialog(false);
  };

  const handleUpgrade = (tier: Tier) => {
    if ((tier === "growth" || tier === "corporate") && settings.profileType === "PERSONAL") {
      updateSettings({ tier, profileType: "BUSINESS" });
      alert("Modus automatisch gewijzigd naar Zakelijk voor dit plan.");
    } else {
      updateSettings({ tier });
    }
  };

  const toggleMaster = () => {
    clickCount.current++;
    if (clickCount.current >= 5) {
      updateSettings({ masterMode: !settings.masterMode });
      clickCount.current = 0;
      alert(`Master Mode ${!settings.masterMode ? "Aan" : "Uit"}`);
    }
  };

  const exportJson = () => {
    const blob = new Blob(
      [JSON.stringify({ accounts, transactions, receipts, settings }, null, 2)],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "suriledger-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = (f?: File) => {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try { importData(JSON.parse(r.result as string)); } catch { alert("Invalid JSON"); }
    };
    r.readAsText(f);
  };

  const openAuditLog = async () => {
    const { getAuditLog } = useLedger.getState();
    const entries = await getAuditLog(50);
    setAuditEntries(entries);
    setShowAuditLog(true);
  };

  return (
    <AppShell>
      <div className="mb-6">
        <h1 onClick={toggleMaster} className="font-display text-3xl font-bold cursor-pointer select-none">
          {t("nav.settings")}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Beheer je tier, beveiliging en backup.</p>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {/* Modus */}
        <section className="rounded-3xl bg-card border border-border p-5 flex flex-col justify-between">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-4">Modus Instellingen</div>
            <div className="flex items-center gap-3">
              <div className={`size-12 rounded-2xl grid place-items-center ${settings.isBusinessMode ? "bg-amber-100 text-amber-700" : "bg-brand/10 text-brand"}`}>
                {settings.isBusinessMode ? <Briefcase className="size-6" /> : <User className="size-6" />}
              </div>
              <div>
                <div className="font-display font-bold text-lg leading-tight">
                  {settings.isBusinessMode ? "Zakelijke Modus" : "Persoonlijke Modus"}
                </div>
                <div className="text-sm text-muted-foreground mt-0.5">
                  {settings.isBusinessMode ? "Bedrijfsdashboard geactiveerd" : "Persoonlijk beheer actief"}
                </div>
              </div>
            </div>
          </div>
          <button
            onClick={() => setShowBusinessDialog(true)}
            className="mt-6 w-full py-2.5 rounded-xl bg-secondary text-foreground font-medium text-sm hover:bg-accent transition flex items-center justify-center gap-2"
          >
            <ArrowRightLeft className="size-4" />
            {settings.isBusinessMode ? "Switch naar Persoonlijk" : "Switch naar Zakelijk"}
          </button>
        </section>

        <AlertDialog open={showBusinessDialog} onOpenChange={setShowBusinessDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Weet je het zeker?</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-4 mt-2">
                  <p>Overschakelen naar de {settings.isBusinessMode ? "Persoonlijke" : "Zakelijke"} modus verandert je dashboard.</p>
                  {!settings.isBusinessMode && !settings.hasSetBusinessBalance && (
                    <div className="bg-secondary/50 p-4 rounded-xl border space-y-3">
                      <p className="font-medium text-foreground text-sm">Wat is je huidige zakelijke saldo?</p>
                      <div className="flex gap-2">
                        <select className="w-24 bg-background border rounded-lg px-2 text-sm outline-none" value={businessCurrency} onChange={(e) => setBusinessCurrency(e.target.value as Currency)}>
                          <option value="SRD">SRD</option>
                          <option value="USD">USD</option>
                          <option value="EUR">EUR</option>
                        </select>
                        <input type="number" className="flex-1 bg-background border rounded-lg px-3 py-2 text-sm outline-none font-num" value={businessBalance} onChange={(e) => setBusinessBalance(e.target.value)} placeholder="0.00" />
                      </div>
                    </div>
                  )}
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuleren</AlertDialogCancel>
              <AlertDialogAction onClick={confirmBusinessMode}>Doorgaan</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Security section */}
        <section className="rounded-3xl bg-card border border-border p-5 md:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="size-4 text-primary" />
            <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Beveiliging</div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              onClick={lock}
              className="flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-secondary text-sm font-medium hover:bg-accent transition"
            >
              <Lock className="size-4" /> App vergrendelen
            </button>
            <button
              onClick={openAuditLog}
              className="flex items-center justify-center gap-2 py-2.5 rounded-2xl bg-secondary text-sm font-medium hover:bg-accent transition"
            >
              <FileText className="size-4" /> Auditlogboek
            </button>
            <div className="py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex items-center justify-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
              <Shield className="size-4" /> AES-256 actief
            </div>
          </div>
        </section>

        {/* Wisselkoersen */}
        <section className="rounded-3xl bg-card border border-border p-6 md:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Wisselkoers Instellingen</div>
            <div className="px-3 py-1 rounded-full bg-brand/10 border border-brand/20 text-brand text-[10px] font-bold uppercase tracking-wider">
              Bron: CBvS (Officieel)
            </div>
          </div>
          
          <div className="grid gap-8 md:grid-cols-2">
            <div className="space-y-6">
              <div className="p-5 rounded-3xl bg-secondary/30 border border-border/50">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-foreground">Parallelle Koers Mode</div>
                    <p className="text-[10px] text-muted-foreground mt-0.5">Handmatige overschrijving voor USD/EUR</p>
                  </div>
                  <button
                    onClick={() => updateSettings({ parallelRateMode: !settings.parallelRateMode })}
                    className={`w-12 h-6 rounded-full transition-all flex items-center px-1 ${settings.parallelRateMode ? "bg-brand shadow-inner" : "bg-muted"}`}
                  >
                    <div className={`size-4 bg-white rounded-full shadow-sm transition-transform ${settings.parallelRateMode ? "translate-x-6" : "translate-x-0"}`} />
                  </button>
                </div>

                <AnimatePresence>
                  {settings.parallelRateMode && (
                    <motion.div 
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="grid grid-cols-2 gap-3 mt-5 pt-5 border-t border-border/40">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">Manual USD</label>
                          <input
                            type="number"
                            step="0.01"
                            className="w-full bg-background border border-border rounded-xl px-4 py-2.5 font-num text-sm focus:ring-2 focus:ring-brand/20 outline-none transition-all"
                            value={settings.manualParallelRate || ""}
                            onChange={(e) => updateSettings({ manualParallelRate: parseFloat(e.target.value) || 0 })}
                            placeholder="0.00"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">Manual EUR</label>
                          <input
                            type="number"
                            step="0.01"
                            className="w-full bg-background border border-border rounded-xl px-4 py-2.5 font-num text-sm focus:ring-2 focus:ring-brand/20 outline-none transition-all"
                            value={settings.manualParallelRateEUR || ""}
                            onChange={(e) => updateSettings({ manualParallelRateEUR: parseFloat(e.target.value) || 0 })}
                            placeholder="0.00"
                          />
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="flex flex-col justify-center">
              {!settings.parallelRateMode && (
                <div className="space-y-4 p-5 rounded-3xl bg-brand/5 border border-brand/10">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-bold text-foreground">Extra Koers Toeslag</label>
                    <span className="px-2 py-0.5 rounded-lg bg-brand text-primary-foreground font-num font-bold text-xs">+{settings.customRateOffsetPercentage || 0}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="10"
                    step="0.5"
                    className="w-full accent-brand"
                    value={settings.customRateOffsetPercentage || 0}
                    onChange={(e) => updateSettings({ customRateOffsetPercentage: parseFloat(e.target.value) })}
                  />
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    Deze toeslag wordt automatisch bovenop de CBvS-koers geteld voor alle berekeningen.
                  </p>
                </div>
              )}
              
              {settings.parallelRateMode && (
                <div className="p-5 rounded-3xl bg-amber-50 border border-amber-100 flex items-start gap-3">
                  <div className="size-8 rounded-xl bg-amber-100 grid place-items-center shrink-0">
                    <Zap className="size-4 text-amber-600" />
                  </div>
                  <p className="text-[11px] text-amber-900/70 leading-relaxed italic">
                    In Parallelle Modus worden de live bankkoersen volledig genegeerd. Je handmatige waarden zijn nu de absolute basis voor je administratie.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Theme */}
        <section className="rounded-3xl bg-card border border-border p-5">
          <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Thema</div>
          <div className="grid grid-cols-3 gap-2 mt-3">
            {(["default", "caribbean", "minimalist", "wealth"] as const).map((thm) => (
              <button key={thm} onClick={() => updateSettings({ theme: thm })} className={`py-2 rounded-2xl font-mono text-[10px] uppercase transition ${(settings.theme || "default") === thm ? "bg-foreground text-background" : "bg-secondary hover:bg-accent"}`}>
                {thm}
              </button>
            ))}
          </div>
        </section>

        {/* Language */}
        <section className="rounded-3xl bg-card border border-border p-5">
          <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{t("settings.language")}</div>
          <div className="grid grid-cols-2 gap-2 mt-3">
            {(["nl", "en"] as Locale[]).map((l) => (
              <button key={l} onClick={() => updateSettings({ locale: l })} className={`py-2 rounded-2xl font-mono text-xs uppercase transition ${settings.locale === l ? "bg-foreground text-background" : "bg-secondary hover:bg-accent"}`}>
                {l === "nl" ? "Nederlands" : "English"}
              </button>
            ))}
          </div>
        </section>

        {/* Backup */}
        <section className="rounded-3xl bg-card border border-border p-5 md:col-span-2">
          <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{t("settings.backup")}</div>
          <p className="text-xs text-muted-foreground/80 mt-1">Exporteer of importeer je grootboek als JSON-bestand.</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button onClick={exportJson} className="py-2.5 rounded-2xl bg-secondary text-sm font-medium hover:bg-accent transition">{t("settings.export")}</button>
            <button onClick={() => fileRef.current?.click()} className="py-2.5 rounded-2xl bg-secondary text-sm font-medium hover:bg-accent transition">{t("settings.import")}</button>
            <input ref={fileRef} hidden type="file" accept="application/json" onChange={(e) => importJson(e.target.files?.[0])} />
          </div>
          
          <div className="mt-4 flex flex-col gap-2">
            <button
              onClick={() => { if (confirm("Reset alle transacties en data? Je instellingen en wachtwoord blijven behouden.")) resetAll(); }}
              className="w-full py-2.5 rounded-2xl border border-destructive/30 text-destructive text-xs font-medium hover:bg-destructive/5 transition"
            >
              Gegevens wissen
            </button>
            
            <button
              onClick={() => { 
                if (confirm("⚠️ KRITIEK: FABRIEKSINSTELLINGEN\n\nDit wist ALLES: transacties, wachtwoord, kluis en instellingen. Je data wordt onherstelbaar vernietigd.\n\nWeet je dit heel zeker?")) {
                  const { factoryReset } = useLedger.getState();
                  factoryReset();
                }
              }}
              className="w-full py-2.5 rounded-2xl bg-destructive text-destructive-foreground text-xs font-bold hover:bg-destructive/90 transition shadow-sm"
            >
              Volledige Fabrieksreset
            </button>
          </div>
        </section>
      </div>

      <Link to="/accounts" className="mt-3 block rounded-2xl bg-foreground text-background py-3 text-center font-medium hover:opacity-90 transition">
        {t("nav.accounts")} →
      </Link>

      <UpgradeModal open={upgradeOpen} onOpenChange={setUpgradeOpen} currentTier={settings.tier} onUpgrade={handleUpgrade} />

      {/* Audit log drawer */}
      <AlertDialog open={showAuditLog} onOpenChange={setShowAuditLog}>
        <AlertDialogContent className="max-w-lg max-h-[80vh] overflow-hidden flex flex-col">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <FileText className="size-4" /> Auditlogboek (laatste 50)
            </AlertDialogTitle>
            <AlertDialogDescription>
              Elke schrijfactie in de database wordt hier onveranderlijk vastgelegd.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex-1 overflow-y-auto space-y-1 mt-2">
            {auditEntries.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">Geen log-entries gevonden.</p>
            ) : (
              auditEntries.map((e) => (
                <div key={e.id} className="text-[11px] font-mono bg-muted/50 rounded-lg p-2 leading-relaxed">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-foreground">{e.action_type}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[9px] ${e.origin === "User" ? "bg-blue-100 text-blue-700" : e.origin === "Bank-API" ? "bg-amber-100 text-amber-700" : "bg-secondary text-muted-foreground"}`}>
                      {e.origin}
                    </span>
                  </div>
                  <div className="text-muted-foreground mt-0.5">
                    {new Date(e.timestamp).toLocaleString("nl-SR")} · {e.table_name} · {e.record_id.slice(0, 8)}…
                  </div>
                  <div className="text-muted-foreground/60 truncate">
                    SHA-256: {e.payload_hash.slice(0, 16)}…
                  </div>
                </div>
              ))
            )}
          </div>
          <AlertDialogFooter className="mt-2">
            <AlertDialogCancel>Sluiten</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
