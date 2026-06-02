import React, { useState, useMemo } from "react";
import { useLedger } from "@/lib/store";
import { useRecurring, calculateSustainability, getUpcomingItems, isItemPaid } from "@/lib/recurring";
import { fmtMoney } from "@/lib/i18n";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  TrendingDown,
  LayoutList,
  ArrowRight,
  Zap,
  Info,
  ChevronRight,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function RecurringHub({ onOpenAdd }: { onOpenAdd: () => void }) {
  const { transactions, settings, approveRecurringItems } = useLedger();
  const { items } = useRecurring();

  // ── Metrics ──
  const thisYm = new Date().toISOString().slice(0, 7);
  const totalOmzet = useMemo(() => {
    return transactions
      .filter((t) => t.isBusiness && t.type === "income" && t.date.startsWith(thisYm))
      .reduce((sum, t) => sum + t.amount, 0); // Simplified SRD sum
  }, [transactions, thisYm]);

  const score = calculateSustainability(items, totalOmzet, {
    usdRate: settings.usdRate,
    eurRate: settings.eurRate,
  });

  const upcoming = useMemo(() => getUpcomingItems(items, 1), [items]);
  const processed = useMemo(() => items.filter(isItemPaid), [items]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleApproveAll = async () => {
    await approveRecurringItems(selectedIds.length > 0 ? selectedIds : upcoming.map((u) => u.id));
    setSelectedIds([]);
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden p-4 md:p-6 gap-6">
      {/* ── Sustainability Header ── */}
      <div
        className={cn(
          "rounded-3xl p-6 border transition-all duration-500",
          score.status === "healthy"
            ? "bg-emerald-50/50 border-emerald-100"
            : score.status === "warning"
              ? "bg-amber-50/50 border-amber-100"
              : "bg-red-50/50 border-red-100",
        )}
      >
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-muted-foreground mb-1">
              Overhead Ratio
            </h2>
            <div className="flex items-baseline gap-2">
              <span
                className={cn(
                  "text-4xl font-num font-black",
                  score.status === "healthy"
                    ? "text-emerald-600"
                    : score.status === "warning"
                      ? "text-amber-600"
                      : "text-red-600",
                )}
              >
                {score.ratio.toFixed(1)}%
              </span>
              <span className="text-xs text-muted-foreground font-medium">van maandomzet</span>
            </div>
          </div>
          <div
            className={cn(
              "p-3 rounded-2xl",
              score.status === "healthy"
                ? "bg-emerald-100 text-emerald-600"
                : score.status === "warning"
                  ? "bg-amber-100 text-amber-600"
                  : "bg-red-100 text-red-600",
            )}
          >
            {score.status === "healthy" ? (
              <CheckCircle2 className="size-6" />
            ) : score.status === "warning" ? (
              <Info className="size-6" />
            ) : (
              <AlertTriangle className="size-6" />
            )}
          </div>
        </div>

        <div className="relative h-2 w-full bg-black/5 rounded-full overflow-hidden mb-3">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(100, score.ratio)}%` }}
            className={cn(
              "h-full rounded-full transition-colors duration-1000",
              score.status === "healthy"
                ? "bg-emerald-500"
                : score.status === "warning"
                  ? "bg-amber-500"
                  : "bg-red-500",
            )}
          />
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">{score.message}</p>
      </div>

      <div className="flex-1 flex flex-col md:flex-row gap-6 overflow-hidden">
        {/* ── Timeline / Upcoming ── */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold flex items-center gap-2 text-lg">
              <Calendar className="size-5 text-brand" /> Te verwerken
            </h3>
            <button
              onClick={onOpenAdd}
              className="size-8 rounded-full bg-brand/10 text-brand grid place-items-center hover:bg-brand/20 transition"
            >
              <Plus className="size-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 pr-2 scrollbar-thin">
            {upcoming.length === 0 ? (
              <div className="py-12 text-center rounded-3xl border border-dashed border-border text-muted-foreground italic text-sm">
                Geen aanstaande posten meer voor deze maand.
              </div>
            ) : (
              upcoming.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleToggleSelect(item.id)}
                  className={cn(
                    "p-4 rounded-2xl border transition-all cursor-pointer group",
                    selectedIds.includes(item.id)
                      ? "bg-brand/5 border-brand shadow-sm"
                      : "bg-card border-border hover:border-brand/30",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "size-10 rounded-xl grid place-items-center text-lg",
                          selectedIds.includes(item.id)
                            ? "bg-brand text-white"
                            : "bg-secondary text-muted-foreground",
                        )}
                      >
                        <Clock className="size-5" />
                      </div>
                      <div>
                        <div className="font-bold text-sm">{item.name}</div>
                        <div className="text-[10px] text-muted-foreground uppercase tracking-widest font-mono">
                          Verwacht op dag {item.dueDay}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-num font-bold text-sm">
                        {fmtMoney(item.amount, item.currency)}
                      </div>
                      <div className="text-[10px] text-muted-foreground font-mono">
                        {item.type === "income" ? "Inkomst" : "Uitgave"}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* ── Summary & Actions ── */}
        <div className="w-full md:w-80 flex flex-col gap-6">
          <div className="p-6 rounded-3xl bg-secondary/50 border border-border space-y-4">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <LayoutList className="size-4" /> Maandoverzicht
            </h3>

            <div className="space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="text-muted-foreground">Totaal verwerkt</span>
                <span className="font-bold text-emerald-600">{processed.length} posten</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-muted-foreground">Nog te gaan</span>
                <span className="font-bold text-brand">{upcoming.length} posten</span>
              </div>
              <div className="pt-2 border-t border-border flex justify-between items-center">
                <span className="text-xs font-bold uppercase tracking-widest">Resterend</span>
                <span className="font-num font-bold">
                  {fmtMoney(
                    upcoming.reduce((s, u) => s + u.amount, 0),
                    "SRD",
                  )}
                </span>
              </div>
            </div>

            <button
              disabled={upcoming.length === 0}
              onClick={handleApproveAll}
              className="w-full py-4 bg-brand text-primary-foreground rounded-2xl font-bold shadow-lg shadow-brand/20 hover:brightness-110 active:scale-[0.98] transition disabled:opacity-30 disabled:shadow-none flex items-center justify-center gap-2"
            >
              {selectedIds.length > 0
                ? `Verwerk ${selectedIds.length} selectie`
                : "Alles Verwerken"}
              <ArrowRight className="size-4" />
            </button>
          </div>

          <div className="p-5 rounded-3xl border border-dashed border-border">
            <div className="flex items-center gap-2 text-xs font-bold mb-2">
              <Zap className="size-3.5 text-amber-500 fill-amber-500" />
              Pro-Tip
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Zet belangrijke posten op 'Auto-Pay' in de instellingen om ze automatisch te laten
              verwerken op de vervaldatum.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
