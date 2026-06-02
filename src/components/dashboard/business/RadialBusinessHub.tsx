import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "@tanstack/react-router";
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Activity,
  BarChart3,
  Package,
  ArrowUpRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CountUpRaw, CountUp, SparkBars } from "@/routes/index";
import { getSectorMeta } from "@/lib/engine/categories";

export interface BusinessMetrics {
  zakelijkSaldo: number;
  totalOmzet: number;
  totalKosten: number;
  nettoWinst: number;
  winstmarge: number;
  voorraadWaarde: number;
  maandOmzet: number[];
  periodLabel: string;
  inventoryCount: number;
  sustainabilityRatio?: number;
}

export function RadialBusinessHub({ metrics }: { metrics: BusinessMetrics }) {
  const [focusedId, setFocusedId] = useState<string>("saldo");

  const RADIUS = 380;

  const widgets = [
    {
      id: "saldo",
      render: (isFocused: boolean) => (
        <div className="h-full rounded-2xl bg-foreground text-background p-7 relative overflow-hidden flex flex-col justify-between">
          <div
            className="absolute inset-0 pointer-events-none opacity-10"
            style={{
              background: "radial-gradient(circle at 80% 20%, #2563eb 0%, transparent 60%)",
            }}
          />
          <div>
            <div className="flex items-center justify-between relative">
              <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-background/50">
                Zakelijk Saldo
              </div>
              <div className="size-9 rounded-xl bg-white/10 grid place-items-center">
                <DollarSign className="size-4.5 text-background/60" />
              </div>
            </div>
            <div
              className={cn(
                "font-num font-semibold tracking-tight transition-all",
                isFocused ? "text-5xl mt-4" : "text-2xl mt-2",
              )}
            >
              <CountUp value={metrics.zakelijkSaldo} currency="SRD" />
            </div>
          </div>
          {isFocused && (
            <div className="mt-6">
              <SparkBars data={metrics.maandOmzet} color="#34d399" />
              <div className="font-mono text-[10px] text-background/40 mt-2 uppercase tracking-widest">
                6-maands omzet trend
              </div>
            </div>
          )}
        </div>
      ),
    },
    {
      id: "overhead",
      render: (isFocused: boolean) => (
        <div
          className={cn(
            "h-full rounded-2xl p-6 border transition-all flex flex-col justify-between",
            metrics.sustainabilityRatio && metrics.sustainabilityRatio > 50
              ? "bg-red-50 border-red-100"
              : metrics.sustainabilityRatio && metrics.sustainabilityRatio > 30
                ? "bg-amber-50 border-amber-100"
                : "bg-indigo-50 border-indigo-100",
          )}
        >
          <div>
            <div className="flex items-center justify-between">
              <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-indigo-700/70">
                Overhead
              </div>
              <div className="size-9 rounded-xl bg-indigo-100 grid place-items-center">
                <Activity className="size-4 text-indigo-700" />
              </div>
            </div>
            <div
              className={cn(
                "font-num font-bold transition-all",
                isFocused ? "text-4xl mt-3" : "text-xl mt-2",
                metrics.sustainabilityRatio && metrics.sustainabilityRatio > 50
                  ? "text-red-900"
                  : metrics.sustainabilityRatio && metrics.sustainabilityRatio > 30
                    ? "text-amber-900"
                    : "text-indigo-900",
              )}
            >
              <CountUpRaw value={metrics.sustainabilityRatio || 0} decimals={1} />%
            </div>
          </div>
          {isFocused && (
            <div className="text-[10px] text-muted-foreground leading-tight italic">
              {metrics.sustainabilityRatio && metrics.sustainabilityRatio > 50
                ? "Kritiek: Vaste lasten slokken je omzet op."
                : "Percentage van omzet besteed aan vaste posten."}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "omzet",
      render: (isFocused: boolean) => (
        <div className="h-full rounded-2xl bg-emerald-50 border border-emerald-100 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-emerald-700/70">
                Omzet
              </div>
              <div className="size-9 rounded-xl bg-emerald-100 grid place-items-center">
                <TrendingUp className="size-4 text-emerald-700" />
              </div>
            </div>
            <div
              className={cn(
                "font-num font-bold text-emerald-900 transition-all",
                isFocused ? "text-4xl mt-3" : "text-xl mt-2",
              )}
            >
              <CountUp value={metrics.totalOmzet} currency="SRD" />
            </div>
            <div className="font-mono text-[11px] text-emerald-600/60 mt-1.5">
              {metrics.periodLabel}
            </div>
          </div>
          {isFocused && (
            <div className="mt-4 h-1.5 rounded-full bg-emerald-200/60">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                style={{ width: metrics.totalOmzet > 0 ? "100%" : "0%" }}
              />
            </div>
          )}
        </div>
      ),
    },
    {
      id: "kosten",
      render: (isFocused: boolean) => (
        <div className="h-full rounded-2xl bg-red-50 border border-red-100 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-red-700/70">
                Kosten
              </div>
              <div className="size-9 rounded-xl bg-red-100 grid place-items-center">
                <TrendingDown className="size-4 text-red-700" />
              </div>
            </div>
            <div
              className={cn(
                "font-num font-bold text-red-900 transition-all",
                isFocused ? "text-4xl mt-3" : "text-xl mt-2",
              )}
            >
              <CountUp value={metrics.totalKosten} currency="SRD" />
            </div>
            <div className="font-mono text-[11px] text-red-600/60 mt-1.5">
              {metrics.periodLabel}
            </div>
          </div>
          {isFocused && (
            <div className="mt-4 h-1.5 rounded-full bg-red-200/60">
              <div
                className="h-full rounded-full bg-red-400 transition-all duration-700"
                style={{
                  width:
                    metrics.totalOmzet > 0
                      ? `${Math.min(100, (metrics.totalKosten / metrics.totalOmzet) * 100)}%`
                      : "0%",
                }}
              />
            </div>
          )}
        </div>
      ),
    },
    {
      id: "netto",
      render: (isFocused: boolean) => {
        const isPos = metrics.nettoWinst >= 0;
        return (
          <div
            className={cn(
              "h-full rounded-2xl border p-6 flex flex-col justify-between",
              isPos ? "bg-blue-50 border-blue-100" : "bg-orange-50 border-orange-100",
            )}
          >
            <div>
              <div className="flex items-center justify-between">
                <div
                  className={cn(
                    "font-mono text-[11px] uppercase tracking-[0.18em]",
                    isPos ? "text-blue-700/70" : "text-orange-700/70",
                  )}
                >
                  Netto Winst
                </div>
                <div
                  className={cn(
                    "size-9 rounded-xl grid place-items-center",
                    isPos ? "bg-blue-100" : "bg-orange-100",
                  )}
                >
                  <Activity className={cn("size-4", isPos ? "text-blue-700" : "text-orange-700")} />
                </div>
              </div>
              <div
                className={cn(
                  "font-num font-bold transition-all",
                  isPos ? "text-blue-900" : "text-orange-900",
                  isFocused ? "text-4xl mt-3" : "text-xl mt-2",
                )}
              >
                {isPos ? "+" : ""}
                <CountUp value={metrics.nettoWinst} currency="SRD" />
              </div>
              <div
                className={cn(
                  "font-mono text-[11px] mt-1.5",
                  isPos ? "text-blue-600/60" : "text-orange-600/60",
                )}
              >
                Omzet − Kosten
              </div>
            </div>
          </div>
        );
      },
    },
    {
      id: "marge",
      render: (isFocused: boolean) => {
        const wm = metrics.winstmarge;
        const margeColor =
          wm >= 30 ? "text-emerald-600" : wm >= 10 ? "text-amber-600" : "text-red-600";
        const margeBg =
          wm >= 30
            ? "bg-emerald-50 border-emerald-100"
            : wm >= 10
              ? "bg-amber-50 border-amber-100"
              : "bg-red-50 border-red-100";
        return (
          <div
            className={cn("h-full rounded-2xl border p-6 flex flex-col justify-between", margeBg)}
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-foreground/50">
                  Winstmarge
                </div>
                <div className="size-9 rounded-xl bg-white/60 grid place-items-center">
                  <BarChart3 className="size-4 text-foreground/50" />
                </div>
              </div>
              <div
                className={cn(
                  "font-num font-bold tabular-nums transition-all",
                  margeColor,
                  isFocused ? "text-5xl mt-3" : "text-2xl mt-2",
                )}
              >
                <CountUpRaw value={wm} decimals={1} />%
              </div>
              {isFocused && (
                <div className="font-mono text-[11px] text-foreground/40 mt-1.5">
                  (Omzet − Kosten) ÷ Omzet
                </div>
              )}
            </div>
            {isFocused && (
              <div>
                <div className="mt-4 h-2.5 rounded-full bg-black/5 overflow-hidden">
                  <motion.div
                    className={cn(
                      "h-full rounded-full",
                      wm >= 30 ? "bg-emerald-500" : wm >= 10 ? "bg-amber-500" : "bg-red-400",
                    )}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, Math.max(0, wm))}%` }}
                    transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
                <div className="flex justify-between mt-1.5">
                  <span className="font-mono text-[9px] text-red-400">0%</span>
                  <span className="font-mono text-[9px] text-amber-500">10%</span>
                  <span className="font-mono text-[9px] text-emerald-500">30%+</span>
                </div>
              </div>
            )}
          </div>
        );
      },
    },
    {
      id: "voorraad",
      render: (isFocused: boolean) => (
        <div className="h-full rounded-2xl bg-violet-50 border border-violet-100 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-violet-700/70">
                Voorraadwaarde
              </div>
              <div className="size-9 rounded-xl bg-violet-100 grid place-items-center">
                <Package className="size-4 text-violet-700" />
              </div>
            </div>
            <div
              className={cn(
                "font-num font-bold text-violet-900 transition-all",
                isFocused ? "text-4xl mt-3" : "text-xl mt-2",
              )}
            >
              <CountUp value={metrics.voorraadWaarde} currency="SRD" />
            </div>
            <div className="font-mono text-[11px] text-violet-600/60 mt-1.5">
              {metrics.inventoryCount} stockbare artikelen
            </div>
          </div>
          {isFocused && (
            <Link
              to="/producten"
              className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-medium text-violet-700 hover:text-violet-900 transition-colors cursor-pointer"
            >
              Beheer voorraad
              <ArrowUpRight className="size-3.5" />
            </Link>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="relative w-full min-h-[900px] flex items-center justify-center overflow-hidden py-12 md:py-24 max-w-5xl mx-auto">
      {/* Background decoration */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.12]">
        <div className="w-[700px] h-[700px] border border-border rounded-full border-dashed" />
        <div className="absolute w-[480px] h-[480px] border border-border rounded-full border-dashed opacity-60" />
      </div>

      <AnimatePresence>
        {widgets.map((widget, i) => {
          const isFocused = focusedId === widget.id;
          const satellites = widgets.filter((w) => w.id !== focusedId);
          const satIndex = satellites.findIndex((s) => s.id === widget.id);

          let x = 0;
          let y = 0;

          if (!isFocused) {
            // Calculate radial position
            const angle = (satIndex / 5) * 2 * Math.PI - Math.PI / 2;
            x = Math.cos(angle) * RADIUS;
            y = Math.sin(angle) * RADIUS;
          }

          return (
            <motion.div
              key={widget.id}
              layoutId={`hub-widget-${widget.id}`}
              onClick={() => {
                if (!isFocused) setFocusedId(widget.id);
              }}
              animate={{
                x,
                y,
                scale: isFocused ? 1 : 0.85,
                opacity: isFocused ? 1 : 0.72,
                zIndex: isFocused ? 10 : 1,
              }}
              transition={{
                type: "spring",
                stiffness: 200,
                damping: 22,
              }}
              className={cn(
                "absolute cursor-pointer",
                isFocused ? "w-[420px] h-[280px]" : "w-[320px] h-[190px]",
                !isFocused && "hover:opacity-90 transition-opacity duration-300",
              )}
            >
              {/* Ultra-subtle floating — barely perceptible, professional */}
              <motion.div
                className="w-full h-full shadow-lg shadow-black/5 rounded-2xl bg-background"
                animate={isFocused ? { y: 0 } : { y: [0, -3, 0] }}
                transition={{
                  repeat: Infinity,
                  duration: 8,
                  ease: "easeInOut",
                  delay: i * 0.6,
                }}
              >
                {widget.render(isFocused)}
              </motion.div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
