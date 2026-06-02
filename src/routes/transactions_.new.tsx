import { createFileRoute, useNavigate } from "@tanstack/react-router";
import React, { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useT } from "@/lib/i18n";
import { useLedger, CATEGORIES } from "@/lib/store";
import type { Currency, TxType, CategoryKey, PaymentMethod, VatRate } from "@/lib/types";
import { Wallet, CreditCard } from "lucide-react";

export const Route = createFileRoute("/transactions_/new")({ component: NewTx });

function NewTx() {
  const t = useT();
  const navigate = useNavigate();
  const { accounts, addTransaction, settings } = useLedger();

  const [type, setType] = useState<TxType>("expense");
  const [amount, setAmount] = useState<string>("");
  const [date, setDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [category, setCategory] = useState<CategoryKey>("groceries");
  const [vatRate, setVatRate] = useState<VatRate>(10);
  const [currency, setCurrency] = useState<Currency>("SRD");
  const [note, setNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");

  // Intuition: suggest account and payment method based on category
  const suggestAccount = (cat: CategoryKey) => {
    const cashCats: CategoryKey[] = ["bus", "groceries", "dining", "transport"];
    const digitalCats: CategoryKey[] = ["ebs", "telesur", "rent", "salary", "freelance"];

    let suggestedPM: PaymentMethod = "cash";
    if (cashCats.includes(cat)) suggestedPM = "cash";
    if (digitalCats.includes(cat)) suggestedPM = "digital";

    setPaymentMethod(suggestedPM);

    const match = accounts.find((a) => a.kind === (suggestedPM === "cash" ? "cash" : "bank"));
    if (match) setAccountId(match.id);
    else setAccountId(""); // Reset if no matching account found
  };

  const handleCategoryClick = (cat: CategoryKey) => {
    setCategory(cat);
    suggestAccount(cat);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return;

    // For transfers, both accounts are required
    if (type === "transfer" && (!accountId || !toAccountId)) return;

    // Use the date string directly as local date (avoid UTC timezone shift)
    const localDate = date + "T12:00:00.000";

    addTransaction({
      date: new Date(localDate).toISOString(),
      type,
      amount: amt,
      currency,
      accountId: accountId || undefined,
      toAccountId: type === "transfer" ? toAccountId : undefined,
      category,
      note,
      vatRate: type === "expense" ? vatRate : undefined,
      // Always pass paymentMethod for cash/digital tracking
      paymentMethod: paymentMethod,
      isBusiness: false,
    });
    navigate({ to: "/transactions" });
  };

  return (
    <AppShell>
      <h1 className="font-display text-2xl font-bold mb-4">{t("tx.new")}</h1>

      <form onSubmit={submit} className="rounded-3xl bg-card border border-border p-5 space-y-4">
        <div className="flex gap-2">
          {(["expense", "income", "transfer"] as TxType[]).map((x) => (
            <button
              key={x}
              type="button"
              onClick={() => setType(x)}
              className={`flex-1 py-2 rounded-2xl font-mono text-[11px] uppercase tracking-widest border ${type === x ? "bg-brand text-primary-foreground border-brand" : "bg-secondary border-border text-muted-foreground"}`}
            >
              {t(`tx.${x}` as never)}
            </button>
          ))}
        </div>

        <Field label={t("tx.amount")}>
          <div className="flex gap-2">
            <input
              required
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="flex-1 font-num text-2xl bg-secondary rounded-2xl px-4 py-3 outline-none focus:ring-2 ring-brand"
            />
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as Currency)}
              className="bg-secondary rounded-2xl px-3 font-mono text-sm"
            >
              <option>SRD</option>
              <option>USD</option>
              <option>EUR</option>
            </select>
          </div>
        </Field>

        <Field label={t("tx.date") || "Datum"}>
          <input
            required
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full bg-secondary rounded-2xl px-4 py-3 outline-none focus:ring-2 ring-brand font-mono text-sm"
          />
        </Field>

        {type !== "transfer" && (
          <Field label="Betaalwijze">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("cash")}
                className={`py-3 rounded-2xl border flex items-center justify-center gap-2 font-medium text-sm transition ${paymentMethod === "cash" ? "bg-brand/10 border-brand text-brand" : "bg-secondary border-border text-muted-foreground"}`}
              >
                <Wallet className="size-4" /> Contant
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod("digital")}
                className={`py-3 rounded-2xl border flex items-center justify-center gap-2 font-medium text-sm transition ${paymentMethod === "digital" ? "bg-brand/10 border-brand text-brand" : "bg-secondary border-border text-muted-foreground"}`}
              >
                <CreditCard className="size-4" /> Digitaal
              </button>
            </div>
          </Field>
        )}

        <Field label={t("tx.account")}>
          <select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="w-full bg-secondary rounded-2xl px-4 py-3"
          >
            <option value="">Geen account (losse boeking)</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.currency})
              </option>
            ))}
          </select>
        </Field>

        {type === "transfer" && accounts.length > 1 && (
          <Field label={t("tx.toAccount")}>
            <select
              value={toAccountId}
              onChange={(e) => setToAccountId(e.target.value)}
              className="w-full bg-secondary rounded-2xl px-4 py-3"
            >
              <option value="" disabled>
                Selecteer doelrekening
              </option>
              {accounts
                .filter((a) => a.id !== accountId)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </Field>
        )}

        <Field label={t("tx.category")}>
          <div className="grid grid-cols-4 gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => handleCategoryClick(c.key)}
                className={`p-2 rounded-2xl border text-center transition ${category === c.key ? "border-brand bg-accent" : "border-border bg-secondary"}`}
              >
                <div className="grid place-items-center h-7 text-muted-foreground">
                  <c.icon className="size-5" />
                </div>
                <div className="font-mono text-[9px] uppercase tracking-wider mt-1 truncate">
                  {c[settings.locale]}
                </div>
              </button>
            ))}
          </div>
        </Field>

        {type === "expense" && settings.tier !== "free" && (
          <Field label={t("tx.vat")}>
            <div className="flex gap-2">
              {([0, 10, 25] as VatRate[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setVatRate(r)}
                  className={`flex-1 py-2 rounded-2xl font-mono text-xs ${vatRate === r ? "bg-foreground text-background" : "bg-secondary"}`}
                >
                  {r}%
                </button>
              ))}
            </div>
          </Field>
        )}

        <Field label={t("tx.note")}>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="..."
            className="w-full bg-secondary rounded-2xl px-4 py-3"
          />
        </Field>

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={() => navigate({ to: "/transactions" })}
            className="flex-1 py-3 rounded-2xl border border-border bg-secondary font-medium"
          >
            {t("tx.cancel")}
          </button>
          <button
            type="submit"
            className="flex-1 py-3 rounded-2xl bg-brand text-primary-foreground font-medium shadow-lg shadow-brand/20"
          >
            {t("tx.save")}
          </button>
        </div>
      </form>
    </AppShell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        {label}
      </span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}
