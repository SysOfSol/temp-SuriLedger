import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { AppShell } from "@/components/AppShell";
import { useT, fmtMoney } from "@/lib/i18n";
import { useLedger, CATEGORIES, monthIncomeExpense, toSRD } from "@/lib/store";
import { Download } from "lucide-react";

export const Route = createFileRoute("/reports")({ component: Reports });

function Reports() {
  const t = useT();
  const { transactions, settings, accounts } = useLedger();
  const m = monthIncomeExpense(transactions, settings);

  const byCat = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.type !== "expense") continue;
      map[tx.category] = (map[tx.category] || 0) + toSRD(tx.amount, tx.currency, settings);
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [transactions, settings]);

  const max = byCat[0]?.[1] || 1;

  const vatRows = useMemo(() => {
    const map: Record<number, { base: number; vat: number }> = {};
    for (const tx of transactions) {
      if (!tx.vatRate) continue;
      const v = toSRD(tx.amount, tx.currency, settings);
      const base = v / (1 + tx.vatRate / 100);
      const vat = v - base;
      map[tx.vatRate] = map[tx.vatRate] || { base: 0, vat: 0 };
      map[tx.vatRate].base += base;
      map[tx.vatRate].vat += vat;
    }
    return Object.entries(map);
  }, [transactions, settings]);

  const exportCsv = () => {
    const header = "date,type,amount,currency,account,category,note,vat\n";
    const rows = transactions
      .map((tx) => {
        const acc = accounts.find((a) => a.id === tx.accountId)?.name ?? "";
        return [
          tx.date,
          tx.type,
          tx.amount,
          tx.currency,
          acc,
          tx.category,
          (tx.note || "").replace(/,/g, " "),
          tx.vatRate ?? "",
        ].join(",");
      })
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "suriledger.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  if ((settings.tier === "free" || settings.tier === "plus") && !settings.masterMode) {
    return (
      <AppShell>
        <div className="rounded-3xl bg-card border border-border p-8 text-center">
          <div className="text-3xl">🔒</div>
          <h2 className="font-display font-bold mt-3">Rapporten</h2>
          <p className="text-sm text-muted-foreground mt-2">Beschikbaar vanaf Pro tier.</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="flex items-center justify-between mb-4">
        <h1 className="font-display text-2xl font-bold">{t("nav.reports")}</h1>
        <button
          onClick={exportCsv}
          className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 font-mono text-[11px] uppercase tracking-widest hover:bg-accent"
        >
          <Download className="size-3.5" /> CSV
        </button>
      </div>

      <section className="rounded-3xl bg-foreground text-background p-6">
        <div className="font-mono text-[10px] uppercase tracking-widest text-background/60">
          {t("reports.month")}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 font-num">
          <div>
            <div className="text-[10px] font-mono uppercase opacity-60">In</div>
            <div className="text-emerald-300">+{fmtMoney(m.inc)}</div>
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase opacity-60">Uit</div>
            <div className="text-orange">−{fmtMoney(m.exp)}</div>
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase opacity-60">Net</div>
            <div className="text-gold">{fmtMoney(m.net)}</div>
          </div>
        </div>
      </section>

      <section className="mt-3 rounded-3xl bg-card border border-border p-5">
        <h2 className="font-display font-semibold mb-3">Per categorie</h2>
        <ul className="space-y-3">
          {byCat.map(([k, v]) => {
            const cat = CATEGORIES.find((c) => c.key === k);
            return (
              <li key={k}>
                <div className="flex items-center justify-between text-sm">
                  <span>
                    {cat?.emoji || "📦"} {cat ? cat[settings.locale] : k}
                  </span>
                  <span className="font-num">{fmtMoney(v)}</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-brand" style={{ width: `${(v / max) * 100}%` }} />
                </div>
              </li>
            );
          })}
          {byCat.length === 0 && <li className="text-sm text-muted-foreground">—</li>}
        </ul>
      </section>

      <section className="mt-3 rounded-3xl bg-card border border-border p-5">
        <h2 className="font-display font-semibold mb-3">{t("reports.vat")}</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="font-mono text-[10px] uppercase text-muted-foreground">
              <th className="text-left py-2">Tarief</th>
              <th className="text-right">Basis</th>
              <th className="text-right">BTW</th>
            </tr>
          </thead>
          <tbody>
            {vatRows.map(([rate, x]) => (
              <tr key={rate} className="border-t border-border">
                <td className="py-2">{rate}%</td>
                <td className="text-right font-num">{fmtMoney(x.base)}</td>
                <td className="text-right font-num text-orange">{fmtMoney(x.vat)}</td>
              </tr>
            ))}
            {vatRows.length === 0 && (
              <tr>
                <td colSpan={3} className="py-3 text-center text-muted-foreground">
                  —
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </AppShell>
  );
}
