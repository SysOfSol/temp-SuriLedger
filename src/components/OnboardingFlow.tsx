import { useState, useRef } from "react";
import { useLedger } from "@/lib/store";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "@tanstack/react-router";
import {
  Wallet,
  Briefcase,
  Home,
  Upload,
  ArrowRight,
  ArrowLeft,
  Check,
  ShoppingCart,
  HardHat,
  Truck,
  UtensilsCrossed,
  Code,
} from "lucide-react";
import { toast } from "sonner";
import type { BusinessSector } from "@/lib/types";
import { SECTOR_META } from "@/lib/engine/categories";

const SECTOR_ICONS: Record<BusinessSector, React.ReactNode> = {
  retail: <ShoppingCart className="size-7" />,
  services: <Code className="size-7" />,
  construction: <HardHat className="size-7" />,
  transport: <Truck className="size-7" />,
  hospitality: <UtensilsCrossed className="size-7" />,
};

export function OnboardingFlow() {
  const { completeOnboarding, importData } = useLedger();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [data, setData] = useState({
    profileType: "PERSONAL" as "PERSONAL" | "BUSINESS",
    currency: "SRD" as "SRD" | "USD" | "EUR",
    income: 0,
    cashBalance: 0,
    bankBalance: 0,
    businessSector: undefined as BusinessSector | undefined,
    businessName: "",
    vatRegistered: false,
  });
  const fileInput = useRef<HTMLInputElement>(null);

  const next = () => setStep((s) => s + 1);
  const back = () => setStep((s) => s - 1);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        await importData(json);
        router.navigate({ to: "/" });
      } catch (e) {
        toast.error("Fout bij importeren");
      }
    };
    reader.readAsText(file);
  };

  const finish = async () => {
    await completeOnboarding({
      tier: "free",
      profileType: data.profileType,
      isBusinessMode: data.profileType === "BUSINESS",
      currency: data.currency,
      income: data.income,
      cashBalance: data.cashBalance,
      bankBalance: data.bankBalance,
      businessSector: data.businessSector,
      businessName: data.businessName || undefined,
      vatRegistered: data.vatRegistered,
    });
    router.navigate({ to: "/" });
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
      <AnimatePresence mode="wait">
        {/* ── Step 1: Persoonlijk of Zakelijk ── */}
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="w-full max-w-sm text-center"
          >
            <h1 className="text-3xl font-display font-bold mb-8">Hoe gebruik je Life Wallet?</h1>
            <div className="grid gap-4">
              <button
                onClick={() => {
                  setData({ ...data, profileType: "PERSONAL" });
                  next();
                }}
                className="p-6 rounded-3xl border-2 border-border hover:border-brand transition text-left"
              >
                <Home className="size-8 mb-4 text-brand" />
                <h2 className="font-bold text-lg">Persoonlijk</h2>
                <p className="text-sm text-muted-foreground">
                  Beheer je salaris en dagelijkse huishoudelijke lasten.
                </p>
              </button>
              <button
                onClick={() => {
                  setData({ ...data, profileType: "BUSINESS" });
                  next(); // Go to new sector selection step
                }}
                className="p-6 rounded-3xl border-2 border-border hover:border-brand transition text-left"
              >
                <Briefcase className="size-8 mb-4 text-brand" />
                <h2 className="font-bold text-lg">Zakelijk / Hossel</h2>
                <p className="text-sm text-muted-foreground">
                  Focus op omzet, voorraadbeheer en zakelijke marges.
                </p>
              </button>
            </div>
          </motion.div>
        )}

        {/* ── Step 2 (Business): Sector kiezen ── */}
        {step === 2 && data.profileType === "BUSINESS" && (
          <motion.div
            key="step2-sector"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="w-full max-w-sm"
          >
            <h1 className="text-2xl font-bold mb-2">In welke sector zit je?</h1>
            <p className="text-sm text-muted-foreground mb-6">
              SuriLedger past categorieën, BTW-tarieven en KPI's automatisch aan op jouw sector.
            </p>
            <div className="grid gap-3">
              {SECTOR_META.map((s) => (
                <button
                  key={s.sector}
                  onClick={() => setData({ ...data, businessSector: s.sector })}
                  className={`p-4 rounded-2xl border-2 text-left flex items-center gap-4 transition ${
                    data.businessSector === s.sector
                      ? "border-brand bg-brand/5"
                      : "border-border hover:border-brand/50"
                  }`}
                >
                  <div
                    className={`text-brand ${data.businessSector === s.sector ? "opacity-100" : "opacity-60"}`}
                  >
                    {SECTOR_ICONS[s.sector]}
                  </div>
                  <div>
                    <p className="font-semibold text-sm">
                      {s.emoji} {s.nl}
                    </p>
                    <p className="text-xs text-muted-foreground">{s.description}</p>
                  </div>
                  {data.businessSector === s.sector && (
                    <Check className="size-4 text-brand ml-auto shrink-0" />
                  )}
                </button>
              ))}
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={back} className="flex-1 py-4 bg-secondary rounded-2xl">
                <ArrowLeft className="size-4 mx-auto" />
              </button>
              <button
                onClick={next}
                disabled={!data.businessSector}
                className="flex-1 py-4 bg-brand text-primary-foreground rounded-2xl font-bold disabled:opacity-40 transition"
              >
                Verder
              </button>
            </div>
          </motion.div>
        )}

        {/* ── Step 2 (Personal): Data importeren of handmatig ── */}
        {step === 2 && data.profileType === "PERSONAL" && (
          <motion.div
            key="step2-import"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="w-full max-w-sm text-center"
          >
            <h1 className="text-2xl font-bold mb-8">Data overzetten?</h1>
            <input
              type="file"
              ref={fileInput}
              onChange={handleImport}
              className="hidden"
              accept=".json"
            />
            <button
              onClick={() => fileInput.current?.click()}
              className="w-full p-6 rounded-3xl border-2 border-dashed border-muted-foreground/30 hover:border-brand flex flex-col items-center gap-4"
            >
              <Upload className="size-8" />
              <span>Importeer uit vorige versie</span>
            </button>
            <button onClick={next} className="mt-6 text-sm text-muted-foreground underline">
              Handmatig instellen
            </button>
          </motion.div>
        )}

        {/* ── Step 3: Financiële Basis (both flows) ── */}
        {step === 3 && (
          <motion.div
            key="step-financial"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="w-full max-w-sm"
          >
            <h1 className="text-2xl font-bold mb-6">
              {data.profileType === "BUSINESS" ? "Zakelijke Start" : "Financiële Basis"}
            </h1>
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] uppercase tracking-wider text-muted-foreground ml-2">
                  Standaard Valuta
                </label>
                <select
                  className="w-full bg-secondary p-4 rounded-2xl outline-none focus:ring-2 focus:ring-brand/20 transition"
                  value={data.currency}
                  onChange={(e) => setData({ ...data, currency: e.target.value as any })}
                >
                  <option value="SRD">SRD</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>

              {data.profileType === "BUSINESS" ? (
                <>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-wider text-muted-foreground ml-2">
                      Bedrijfsnaam (optioneel)
                    </label>
                    <input
                      type="text"
                      className="w-full bg-secondary p-4 rounded-2xl outline-none focus:ring-2 focus:ring-brand/20 transition"
                      placeholder="Bijv. Pinas Trading N.V."
                      value={data.businessName}
                      onChange={(e) => setData({ ...data, businessName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase tracking-wider text-muted-foreground ml-2">
                        Bedrag in Kas (Contant)
                      </label>
                      <input
                        type="number"
                        className="w-full bg-secondary p-4 rounded-2xl outline-none focus:ring-2 focus:ring-brand/20 transition"
                        placeholder="0.00"
                        value={data.cashBalance || ""}
                        onChange={(e) => setData({ ...data, cashBalance: +e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase tracking-wider text-muted-foreground ml-2">
                        Bedrag op de Bank (Digitaal)
                      </label>
                      <input
                        type="number"
                        className="w-full bg-secondary p-4 rounded-2xl outline-none focus:ring-2 focus:ring-brand/20 transition"
                        placeholder="0.00"
                        value={data.bankBalance || ""}
                        onChange={(e) => setData({ ...data, bankBalance: +e.target.value })}
                      />
                    </div>
                  </div>
                  {/* BTW-registratie toggle */}
                  <button
                    onClick={() => setData({ ...data, vatRegistered: !data.vatRegistered })}
                    className={`w-full p-4 rounded-2xl border-2 text-left flex items-center justify-between transition ${
                      data.vatRegistered ? "border-brand bg-brand/5" : "border-border"
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-sm">BTW-plichtig bedrijf</p>
                      <p className="text-xs text-muted-foreground">
                        BTW aangifte & calculator activeren (10% standaard)
                      </p>
                    </div>
                    <div
                      className={`w-10 h-6 rounded-full transition-colors ${
                        data.vatRegistered ? "bg-brand" : "bg-muted"
                      } flex items-center px-1`}
                    >
                      <div
                        className={`w-4 h-4 bg-white rounded-full shadow transition-transform ${
                          data.vatRegistered ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </div>
                  </button>
                  <p className="text-[10px] text-muted-foreground px-2 leading-tight">
                    Dit wordt ingesteld als je startkapitaal. Je kunt later meer rekeningen
                    toevoegen.
                  </p>
                </>
              ) : (
                <>
                  <input
                    type="number"
                    className="w-full bg-secondary p-4 rounded-2xl outline-none focus:ring-2 focus:ring-brand/20 transition"
                    placeholder="Maandelijks Inkomen"
                    value={data.income || ""}
                    onChange={(e) => setData({ ...data, income: +e.target.value })}
                  />
                  <input
                    type="number"
                    className="w-full bg-secondary p-4 rounded-2xl outline-none focus:ring-2 focus:ring-brand/20 transition"
                    placeholder="Cash Saldo"
                    value={data.cashBalance || ""}
                    onChange={(e) => setData({ ...data, cashBalance: +e.target.value })}
                  />
                  <input
                    type="number"
                    className="w-full bg-secondary p-4 rounded-2xl outline-none focus:ring-2 focus:ring-brand/20 transition"
                    placeholder="Bank Saldo"
                    value={data.bankBalance || ""}
                    onChange={(e) => setData({ ...data, bankBalance: +e.target.value })}
                  />
                </>
              )}
            </div>
            <div className="flex gap-3 mt-8">
              <button onClick={back} className="flex-1 py-4 bg-secondary rounded-2xl">
                <ArrowLeft className="size-4 mx-auto" />
              </button>
              <button
                onClick={finish}
                className="flex-1 py-4 bg-brand text-primary-foreground rounded-2xl font-bold"
              >
                Afronden
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
