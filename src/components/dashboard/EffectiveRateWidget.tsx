import { useLedger, getEffectiveRate } from "@/lib/store";
import { TrendingUp, Info, ShieldCheck, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

export function EffectiveRateWidget() {
  const { settings } = useLedger();

  const usdRate = getEffectiveRate("USD", settings);
  const eurRate = getEffectiveRate("EUR", settings);

  const isParallel = settings.parallelRateMode && settings.manualParallelRate > 0;
  const isOffset = !isParallel && settings.customRateOffsetPercentage !== 0;

  let sourceLabel = settings.rateSourcePreference === "CBVS" ? "CBVS (Officieel)" : "DSB (Bank)";
  let sourceIcon = <ShieldCheck className="size-3" />;
  let sourceColor = "text-emerald-600 bg-emerald-50 border-emerald-100 dark:bg-emerald-950/30 dark:border-emerald-900";

  if (isParallel) {
    sourceLabel = "Handmatig (Parallel)";
    sourceIcon = <Zap className="size-3" />;
    sourceColor = "text-amber-600 bg-amber-50 border-amber-100 dark:bg-amber-950/30 dark:border-amber-900";
  } else if (settings.rateSourcePreference === "MANUAL") {
    sourceLabel = "Handmatig";
    sourceIcon = <TrendingUp className="size-3" />;
    sourceColor = "text-blue-600 bg-blue-50 border-blue-100 dark:bg-blue-950/30 dark:border-blue-900";
  } else if (isOffset) {
    sourceLabel = `${settings.rateSourcePreference} + Offset`;
    sourceIcon = <Info className="size-3" />;
    sourceColor = "text-blue-600 bg-blue-50 border-blue-100 dark:bg-blue-950/30 dark:border-blue-900";
  }

  return (
    <div className="rounded-2xl bg-card border border-border p-4 shadow-sm relative overflow-hidden">
      {settings.rateSourcePreference === "CBVS" && !isParallel && (
        <div className="absolute top-0 right-0 px-2 py-0.5 bg-brand text-brand-foreground text-[8px] font-bold uppercase rounded-bl-lg">
          Primair
        </div>
      )}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-brand" />
          <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
            Actieve Wisselkoers
          </span>
        </div>
        <div className={cn(
          "px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-tighter border flex items-center gap-1",
          sourceColor
        )}>
          {sourceIcon}
          {sourceLabel}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-0.5">
          <div className="text-[10px] text-muted-foreground font-medium uppercase">USD naar SRD</div>
          <div className="text-xl font-num font-bold tracking-tight">
            {usdRate.toFixed(2)}
          </div>
        </div>
        <div className="space-y-0.5 border-l border-border pl-3">
          <div className="text-[10px] text-muted-foreground font-medium uppercase">EUR naar SRD</div>
          <div className="text-xl font-num font-bold tracking-tight">
            {eurRate.toFixed(2)}
          </div>
        </div>
      </div>
      
      <p className="text-[9px] text-muted-foreground mt-3 leading-tight italic">
        Dit is de koers die SuriLedger gebruikt voor alle nieuwe transacties en omzetberekeningen.
      </p>
    </div>
  );
}
