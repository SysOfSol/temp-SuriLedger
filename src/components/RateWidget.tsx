import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, RefreshCw, TrendingUp } from "lucide-react";
import { getExchangeRates } from "@/lib/engine";

export function RateWidget() {
  const [isExpanded, setIsExpanded] = useState(false);

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["exchangeRates"],
    queryFn: () => getExchangeRates(),
    refetchInterval: 15 * 60 * 1000,
  });

  if (isLoading) {
    return (
      <section className="mt-3 rounded-3xl bg-card border border-border p-5">
        <div className="h-4 w-40 rounded shimmer mb-4" />
        <div className="grid grid-cols-3 gap-2">
          <div className="h-20 rounded-2xl shimmer" />
          <div className="h-20 rounded-2xl shimmer" />
          <div className="h-20 rounded-2xl shimmer" />
        </div>
      </section>
    );
  }

  if (isError || !data) return null;

  const { bestRates, rates, updatedAt } = data;

  return (
    <section className="mt-3 rounded-3xl bg-card border border-border overflow-hidden transition-all duration-300">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsExpanded(!isExpanded)}
        className="p-5 cursor-pointer hover:bg-accent/50 transition-colors"
      >
        <div className="flex items-center justify-between">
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
          <div className="flex items-center gap-3">
            <button
              onClick={(e) => {
                e.stopPropagation();
                refetch();
              }}
              disabled={isFetching}
              className="size-8 rounded-full bg-secondary grid place-items-center hover:bg-accent transition disabled:opacity-50"
            >
              <RefreshCw className={`size-3 ${isFetching ? "animate-spin" : ""}`} />
            </button>
            <ChevronDown
              className={`size-4 text-muted-foreground transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`}
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-secondary px-3 py-3">
            <div className="font-mono text-[10px] uppercase text-muted-foreground">USD / SRD</div>
            <div className="font-num text-lg mt-1">
              {parseFloat(bestRates.bestSellUSD).toFixed(2)}
            </div>
            <div className="font-mono text-[9px] text-muted-foreground mt-0.5">Best Sell</div>
          </div>
          <div className="rounded-2xl bg-secondary px-3 py-3">
            <div className="font-mono text-[10px] uppercase text-muted-foreground">EUR / SRD</div>
            <div className="font-num text-lg mt-1">
              {parseFloat(bestRates.bestSellEUR).toFixed(2)}
            </div>
            <div className="font-mono text-[9px] text-muted-foreground mt-0.5">Best Sell</div>
          </div>
          <div className="rounded-2xl bg-brand text-primary-foreground px-3 py-3">
            <div className="font-mono text-[10px] uppercase opacity-70">EUR / USD</div>
            <div className="font-num text-lg mt-1">
              {(parseFloat(bestRates.bestSellEUR) / parseFloat(bestRates.bestSellUSD)).toFixed(4)}
            </div>
            <div className="font-mono text-[9px] opacity-70 mt-0.5">Cross Rate</div>
          </div>
        </div>
      </div>

      <div
        className={`grid transition-all duration-300 ease-in-out ${isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
      >
        <div className="overflow-hidden bg-secondary/30">
          <div className="p-5 pt-0 space-y-2">
            <div className="pt-4 border-t border-border/50">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-3">
                Individuele Banken
              </div>
              <div className="space-y-2">
                {rates.map((bank) => (
                  <div
                    key={bank.name}
                    className="flex items-center justify-between p-3 rounded-2xl bg-card border border-border/50 text-[11px]"
                  >
                    <span className="font-medium">{bank.name}</span>
                    <div className="flex gap-4 font-mono">
                      <div className="flex flex-col items-end">
                        <span className="text-[9px] text-muted-foreground uppercase tracking-tighter">
                          USD Sell
                        </span>
                        <span className="font-bold">
                          {bank.rates.find((r) => r.currency === "USD")?.sell || "0.00"}
                        </span>
                      </div>
                      <div className="flex flex-col items-end border-l border-border pl-4">
                        <span className="text-[9px] text-muted-foreground uppercase tracking-tighter">
                          EUR Sell
                        </span>
                        <span className="font-bold">
                          {bank.rates.find((r) => r.currency === "EUR")?.sell || "0.00"}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
