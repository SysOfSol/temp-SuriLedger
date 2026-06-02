import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useT, fmtMoney } from "@/lib/i18n";
import { useLedger, accountBalance } from "@/lib/store";
import type { AccountKind, Currency } from "@/lib/types";
import { Plus, Trash2 } from "lucide-react";

export const Route = createFileRoute("/accounts")({ component: AccountsPage });

function AccountsPage() {
  const t = useT();
  const { accounts, transactions, addAccount, removeAccount } = useLedger();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<AccountKind>("bank");
  const [currency, setCurrency] = useState<Currency>("SRD");
  const [opening, setOpening] = useState("0");

  return (
    <AppShell>
      <h1 className="font-display text-2xl font-bold mb-4">{t("nav.accounts")}</h1>
      <ul className="space-y-3">
        {accounts.map((a) => {
          const bal = accountBalance(a.id, accounts, transactions);
          return (
            <li
              key={a.id}
              className="rounded-3xl bg-card border border-border p-5 flex items-center justify-between"
            >
              <div>
                <div className="font-display font-semibold">{a.name}</div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mt-1">
                  {a.kind} · {a.currency}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="font-num text-lg">{fmtMoney(bal, a.currency)}</div>
                <button
                  onClick={() => removeAccount(a.id)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <button
        onClick={() => setOpen((o) => !o)}
        className="mt-4 w-full rounded-2xl bg-brand text-primary-foreground py-3 font-medium flex items-center justify-center gap-2"
      >
        <Plus className="size-4" /> {t("accounts.add")}
      </button>

      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addAccount({ name, kind, currency, openingBalance: parseFloat(opening) || 0 });
            setOpen(false);
            setName("");
            setOpening("0");
          }}
          className="mt-3 rounded-3xl bg-card border border-border p-5 space-y-3"
        >
          <input
            required
            placeholder="Naam"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-secondary rounded-2xl px-4 py-3"
          />
          <div className="flex gap-2">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as AccountKind)}
              className="flex-1 bg-secondary rounded-2xl px-4 py-3"
            >
              <option value="cash">Cash</option>
              <option value="bank">Bank</option>
              <option value="savings">Spaar</option>
              <option value="wallet">Wallet</option>
            </select>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as Currency)}
              className="bg-secondary rounded-2xl px-4 py-3"
            >
              <option>SRD</option>
              <option>USD</option>
              <option>EUR</option>
            </select>
          </div>
          <input
            type="number"
            step="0.01"
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
            className="w-full bg-secondary rounded-2xl px-4 py-3 font-num"
          />
          <button type="submit" className="w-full rounded-2xl bg-foreground text-background py-3">
            {t("tx.save")}
          </button>
        </form>
      )}
    </AppShell>
  );
}
