import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useLedger, toSRD } from "@/lib/store";
import { Users, Phone, MessageCircle, ArrowLeft, ArrowUpRight } from "lucide-react";
import { openWhatsApp } from "@/lib/engine/crm";
import { fmtMoney } from "@/lib/i18n";

export const Route = createFileRoute("/klanten/$customerId")({
  component: KlantDetail,
});

function KlantDetail() {
  const { customerId } = Route.useParams();
  const { customers, transactions, settings } = useLedger();

  const customer = customers.find((c) => c.id === customerId);
  const customerTxs = transactions
    .filter((t) => t.customerId === customerId)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  if (!customer) {
    return (
      <AppShell>
        <div className="text-center py-20">Klant niet gevonden</div>
      </AppShell>
    );
  }

  const handleWhatsApp = () => {
    // Pak de meest recente transactie voor de context
    const latestTx = customerTxs[0];
    if (latestTx) {
      openWhatsApp({ customer, transaction: latestTx });
    }
  };

  return (
    <AppShell>
      <div className="mb-6">
        <Link
          to="/klanten"
          className="inline-flex items-center text-xs text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="size-3 mr-1" /> Terug naar klanten
        </Link>
        <div className="flex items-center justify-between">
          <h1 className="font-display text-3xl font-bold">{customer.name}</h1>
          {customer.whatsApp && (
            <button
              onClick={handleWhatsApp}
              className="flex items-center gap-2 bg-emerald-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-emerald-600 transition"
            >
              <MessageCircle className="size-4" /> WhatsApp
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <div className="p-5 rounded-3xl bg-card border border-border">
          <div className="text-xs text-muted-foreground uppercase font-mono mb-1">Totale Omzet</div>
          <div className="text-2xl font-bold text-brand">
            {fmtMoney(customer.totalSpend || 0, "SRD")}
          </div>
        </div>
        <div className="p-5 rounded-3xl bg-card border border-border">
          <div className="text-xs text-muted-foreground uppercase font-mono mb-1">Transacties</div>
          <div className="text-2xl font-bold text-foreground">{customerTxs.length}</div>
        </div>
      </div>

      {/* Transactie Geschiedenis */}
      <h2 className="font-display text-lg font-semibold mb-4">Historie</h2>
      <div className="grid gap-2">
        {customerTxs.map((t) => (
          <div
            key={t.id}
            className="p-4 rounded-2xl bg-card border border-border flex items-center justify-between"
          >
            <div>
              <div className="text-sm font-medium">{new Date(t.date).toLocaleDateString()}</div>
              <div className="text-xs text-muted-foreground">{t.note}</div>
            </div>
            <div
              className={`font-bold font-num ${t.type === "income" ? "text-emerald-600" : "text-red-600"}`}
            >
              {t.type === "income" ? "+" : "-"}
              {fmtMoney(t.amount, t.currency)}
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
