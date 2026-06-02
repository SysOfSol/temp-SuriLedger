import { useQuery } from "@tanstack/react-query";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getExchangeRates } from "@/lib/engine";
import { useLedger, getEffectiveRate } from "@/lib/store";

export function RateWidgetCompact() {
  const { settings } = useLedger();

  const activeUsd = getEffectiveRate("USD", settings);
  const activeEur = getEffectiveRate("EUR", settings);

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["exchangeRates"],
    queryFn: () => getExchangeRates(),
    refetchInterval: 15 * 60 * 1000,
  });

  if (isLoading) {
    return <div className="h-9 w-28 sm:w-56 rounded-full shimmer" />;
  }

  if (isError || !data) return null;

  const { bestRates, rates, updatedAt } = data;
  const usd = parseFloat(bestRates.bestSellUSD);
  const eur = parseFloat(bestRates.bestSellEUR);
  const cross = (eur / usd).toFixed(4);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className="group flex items-center gap-2 rounded-full border border-brand/30 bg-card/95 backdrop-blur px-3 h-9 hover:bg-accent transition shadow-sm"
          aria-label="Actieve wisselkoers"
        >
          <ShieldCheck className="size-3.5 text-brand" />
          <span className="font-mono text-[11px] tabular-nums font-bold">
            <span className="text-muted-foreground font-medium">USD</span> {activeUsd.toFixed(2)}
            <span className="hidden sm:inline">
              {" "}
              · <span className="text-muted-foreground font-medium">EUR</span> {activeEur.toFixed(2)}
            </span>
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[320px] p-0 rounded-2xl overflow-hidden">
        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                </span>
                Live wisselkoersen
              </div>
              <div className="font-mono text-[10px] text-muted-foreground/70 mt-1">
                Engine ·{" "}
                {new Date(updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="size-8 rounded-full bg-secondary grid place-items-center hover:bg-accent transition disabled:opacity-50"
              aria-label="Vernieuwen"
            >
              <RefreshCw className={`size-3 ${isFetching ? "animate-spin" : ""}`} />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-secondary px-3 py-3">
              <div className="font-mono text-[9px] uppercase text-muted-foreground">USD / SRD</div>
              <div className="font-num text-base mt-1">{usd.toFixed(2)}</div>
            </div>
            <div className="rounded-2xl bg-secondary px-3 py-3">
              <div className="font-mono text-[9px] uppercase text-muted-foreground">EUR / SRD</div>
              <div className="font-num text-base mt-1">{eur.toFixed(2)}</div>
            </div>
            <div className="rounded-2xl bg-brand text-primary-foreground px-3 py-3">
              <div className="font-mono text-[9px] uppercase opacity-70">EUR / USD</div>
              <div className="font-num text-base mt-1">{cross}</div>
            </div>
          </div>
        </div>

        <div className="bg-secondary/30 p-4 pt-3 border-t border-border/50">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">
            Banken
          </div>
          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {rates.map((bank) => (
              <div
                key={bank.name}
                className="flex items-center justify-between p-2 rounded-xl bg-card border border-border/50 text-[11px]"
              >
                <span className="font-medium">{bank.name}</span>
                <div className="flex gap-3 font-num tabular-nums">
                  <span>
                    <span className="text-muted-foreground text-[9px]">USD </span>
                    {bank.rates.find((r) => r.currency === "USD")?.sell || "—"}
                  </span>
                  <span className="border-l border-border pl-3">
                    <span className="text-muted-foreground text-[9px]">EUR </span>
                    {bank.rates.find((r) => r.currency === "EUR")?.sell || "—"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
