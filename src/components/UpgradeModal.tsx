import { motion, AnimatePresence } from "framer-motion";
import { Check, X, Sparkles, Building2, Wallet, Briefcase } from "lucide-react";
import type { Tier } from "@/lib/types";

interface UpgradeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentTier: Tier;
  onUpgrade: (tier: Tier) => void;
}

const PLANS = [
  {
    id: "free" as Tier,
    name: "Life Wallet",
    icon: Wallet,
    modes: "Persoonlijk & Zakelijk",
    price: "Gratis",
    features: ["Basis grootboek", "Limiet op transacties", "Standaard categorieën"],
    comingSoon: false,
  },
  {
    id: "plus" as Tier,
    name: "Life Wallet Plus",
    icon: Sparkles,
    modes: "Persoonlijk & Zakelijk",
    price: "€4.99 / mnd",
    features: [
      "Onbeperkte transacties",
      "AI Assistent",
      "Slimme bonnetjes scanner",
      "Aangepaste categorieën",
    ],
    comingSoon: false,
    popular: true,
  },
  {
    id: "pro" as Tier,
    name: "Growth Hub",
    icon: Briefcase,
    modes: "Alleen Zakelijk",
    price: "€14.99 / mnd",
    features: ["Geavanceerde rapportages", "BTW overzicht", "Meerdere gebruikers"],
    comingSoon: true,
  },
  {
    id: "corporate" as Tier,
    name: "Corporate",
    icon: Building2,
    modes: "Alleen Zakelijk",
    price: "Op aanvraag",
    features: ["API toegang", "Boekhouder koppeling", "Premium support"],
    comingSoon: true,
  },
];

export function UpgradeModal({ open, onOpenChange, currentTier, onUpgrade }: UpgradeModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => onOpenChange(false)}
            className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: 100, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 100, scale: 0.95 }}
            transition={{ type: "spring", bounce: 0, duration: 0.4 }}
            className="fixed inset-x-4 bottom-4 top-20 z-50 md:inset-auto md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:w-full md:max-w-4xl md:h-[80vh] bg-card border border-border shadow-2xl rounded-3xl overflow-hidden flex flex-col"
          >
            <div className="flex items-center justify-between p-6 border-b border-border/50 shrink-0">
              <div>
                <h2 className="text-2xl font-display font-bold">Kies je plan</h2>
                <p className="text-sm text-muted-foreground">Upgrade voor meer mogelijkheden.</p>
              </div>
              <button
                onClick={() => onOpenChange(false)}
                className="size-10 grid place-items-center rounded-full bg-secondary hover:bg-accent transition"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-secondary/30">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {PLANS.map((plan) => {
                  const Icon = plan.icon;
                  const isCurrent = currentTier === plan.id;
                  return (
                    <div
                      key={plan.id}
                      className={`relative flex flex-col p-5 rounded-2xl border transition-all duration-300 ${plan.popular ? "bg-card border-brand shadow-xl shadow-brand/10 scale-[1.02]" : "bg-card border-border hover:border-brand/50"} ${plan.comingSoon ? "opacity-75" : ""}`}
                    >
                      {plan.popular && (
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-brand text-primary-foreground text-[10px] font-bold uppercase tracking-widest rounded-full">
                          Meest Gekozen
                        </div>
                      )}
                      {plan.comingSoon && (
                        <div className="absolute top-4 right-4 px-2 py-0.5 bg-secondary text-muted-foreground text-[9px] font-bold uppercase tracking-widest rounded-full border border-border">
                          Coming Soon
                        </div>
                      )}

                      <div className="flex items-center gap-3 mb-4 mt-2">
                        <div
                          className={`size-10 rounded-xl grid place-items-center ${plan.popular ? "bg-brand/10 text-brand" : "bg-secondary text-foreground"}`}
                        >
                          <Icon className="size-5" />
                        </div>
                        <div>
                          <h3 className="font-bold font-display">{plan.name}</h3>
                          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">
                            {plan.modes}
                          </p>
                        </div>
                      </div>

                      <div className="mb-6">
                        <div className="text-2xl font-bold">{plan.price}</div>
                      </div>

                      <ul className="space-y-3 mb-8 flex-1">
                        {plan.features.map((f, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2 text-sm text-muted-foreground"
                          >
                            <Check className="size-4 text-emerald-500 shrink-0 mt-0.5" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>

                      <button
                        disabled={isCurrent || plan.comingSoon}
                        onClick={() => {
                          onUpgrade(plan.id);
                          onOpenChange(false);
                        }}
                        className={`w-full py-2.5 rounded-xl text-sm font-medium transition ${isCurrent ? "bg-secondary text-muted-foreground cursor-default" : plan.comingSoon ? "bg-secondary/50 text-muted-foreground cursor-not-allowed" : plan.popular ? "bg-brand text-primary-foreground hover:brightness-110 shadow-lg shadow-brand/20" : "bg-foreground text-background hover:opacity-90"}`}
                      >
                        {isCurrent
                          ? "Huidig Plan"
                          : plan.comingSoon
                            ? "Binnenkort"
                            : "Kies " + plan.name}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
