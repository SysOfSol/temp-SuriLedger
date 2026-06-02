import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ListChecks, Plus, X, Zap, Receipt } from "lucide-react";
import { QuickAddOneOff } from "./QuickAddOneOff";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onAddRecurring: () => void;
}

export function QuickActionMenu({ open, onOpenChange, onAddRecurring }: Props) {
  const [oneOffOpen, setOneOffOpen] = useState(false);

  const handleNewTransaction = () => {
    onOpenChange(false);
    setTimeout(() => setOneOffOpen(true), 150);
  };

  const handleNewRecurring = () => {
    onOpenChange(false);
    setTimeout(() => onAddRecurring(), 150);
  };

  return (
    <>
      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
              onClick={() => onOpenChange(false)}
            />
            <motion.div
              key="menu"
              initial={{ opacity: 0, y: 80 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 80 }}
              transition={{ type: "spring", stiffness: 400, damping: 32 }}
              className="fixed bottom-0 left-0 right-0 z-50 px-4 pb-8 pt-2"
            >
              <div className="flex justify-center mb-3">
                <div className="w-10 h-1 rounded-full bg-white/20" />
              </div>
              <div className="bg-card border border-border rounded-3xl overflow-hidden shadow-2xl shadow-black/30">
                <div className="flex items-center justify-between px-5 pt-5 pb-3">
                  <div>
                    <h2 className="font-display font-semibold text-base">Wat wil je toevoegen?</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">Kies een type boeking</p>
                  </div>
                  <button
                    onClick={() => onOpenChange(false)}
                    className="size-8 rounded-full bg-secondary grid place-items-center text-muted-foreground hover:text-foreground hover:bg-accent transition cursor-pointer"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <div className="px-4 pb-5 space-y-2">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={handleNewTransaction}
                    className="w-full flex items-center gap-4 p-4 rounded-2xl bg-brand text-primary-foreground hover:brightness-110 transition-all cursor-pointer text-left group"
                  >
                    <div className="size-11 rounded-2xl bg-white/15 grid place-items-center shrink-0 group-hover:bg-white/20 transition">
                      <Receipt className="size-5" />
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold text-sm">Losse boeking</div>
                      <div className="text-[11px] text-primary-foreground/70 mt-0.5">
                        Dagelijkse uitgave of inkomst eenmalig boeken
                      </div>
                    </div>
                    <Plus className="size-4 text-primary-foreground/60 shrink-0" />
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={handleNewRecurring}
                    className="w-full flex items-center gap-4 p-4 rounded-2xl bg-secondary border border-border hover:bg-accent transition-all cursor-pointer text-left group"
                  >
                    <div className="size-11 rounded-2xl bg-brand/10 grid place-items-center shrink-0 group-hover:bg-brand/15 transition">
                      <ListChecks className="size-5 text-brand" />
                    </div>
                    <div className="flex-1">
                      <div className="font-semibold text-sm">Vaste last</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">
                        Maandelijks terugkerende betaling instellen
                      </div>
                    </div>
                    <Zap className="size-4 text-muted-foreground shrink-0" />
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <QuickAddOneOff open={oneOffOpen} onOpenChange={setOneOffOpen} />
    </>
  );
}
