import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useT, fmtMoney } from "@/lib/i18n";
import { useLedger, CATEGORIES } from "@/lib/store";
import type { CategoryKey, Currency, VatRate } from "@/lib/types";
import { Camera, Check } from "lucide-react";

export const Route = createFileRoute("/receipts")({ component: ReceiptsPage });

interface Draft {
  vendor: string;
  total: number;
  currency: Currency;
  vatRate: VatRate;
  category: CategoryKey;
  imageDataUrl?: string;
}

const VENDORS = [
  { v: "Choi's Supermarket", c: "groceries" as CategoryKey },
  { v: "EBS", c: "ebs" as CategoryKey },
  { v: "Telesur", c: "telesur" as CategoryKey },
  { v: "Roopram Roti", c: "dining" as CategoryKey },
  { v: "Esso Tankstation", c: "transport" as CategoryKey },
];

function mockOcr(): Omit<Draft, "imageDataUrl"> {
  const v = VENDORS[Math.floor(Math.random() * VENDORS.length)];
  return {
    vendor: v.v,
    total: Math.round((Math.random() * 400 + 30) * 100) / 100,
    currency: "SRD",
    vatRate: 10,
    category: v.c,
  };
}

function ReceiptsPage() {
  const t = useT();
  const { receipts, addReceipt, addTransaction, accounts, settings } = useLedger();
  const [draft, setDraft] = useState<Draft | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const onFile = (f?: File) => {
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ocr = mockOcr();
      setDraft({ ...ocr, imageDataUrl: reader.result as string });
    };
    reader.readAsDataURL(f);
  };

  const confirm = async () => {
    if (!draft || !accounts[0]) return;
    const r = await addReceipt(draft);
    addTransaction({
      date: new Date().toISOString(),
      type: "expense",
      amount: draft.total,
      currency: draft.currency,
      accountId: accounts[0].id,
      category: draft.category,
      note: draft.vendor,
      vatRate: draft.vatRate,
      receiptId: r.id,
      paymentMethod: "cash",
      isBusiness: false,
    });
    setDraft(null);
  };

  if (settings.tier === "free" && !settings.masterMode) {
    return (
      <AppShell>
        <Locked feature="Kwitanties" />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <h1 className="font-display text-2xl font-bold mb-4">{t("nav.receipts")}</h1>

      <button
        onClick={() => inputRef.current?.click()}
        className="w-full rounded-3xl bg-brand text-primary-foreground p-6 flex flex-col items-center gap-2"
      >
        <Camera className="size-8" />
        <span className="font-display font-semibold">{t("receipts.upload")}</span>
        <span className="font-mono text-[10px] uppercase tracking-widest opacity-70">
          {t("receipts.scan")}
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => onFile(e.target.files?.[0])}
      />

      {draft && (
        <div className="mt-4 rounded-3xl bg-card border border-border p-5 space-y-3">
          {draft.imageDataUrl && (
            <img
              src={draft.imageDataUrl}
              alt="receipt"
              className="w-full max-h-48 object-cover rounded-2xl"
            />
          )}
          <input
            value={draft.vendor}
            onChange={(e) => setDraft({ ...draft, vendor: e.target.value })}
            className="w-full bg-secondary rounded-2xl px-4 py-3"
          />
          <div className="flex gap-2">
            <input
              type="number"
              step="0.01"
              value={draft.total}
              onChange={(e) => setDraft({ ...draft, total: parseFloat(e.target.value) })}
              className="flex-1 bg-secondary rounded-2xl px-4 py-3 font-num"
            />
            <select
              value={draft.currency}
              onChange={(e) => setDraft({ ...draft, currency: e.target.value as Currency })}
              className="bg-secondary rounded-2xl px-3"
            >
              <option>SRD</option>
              <option>USD</option>
              <option>EUR</option>
            </select>
          </div>
          <select
            value={draft.category}
            onChange={(e) => setDraft({ ...draft, category: e.target.value as CategoryKey })}
            className="w-full bg-secondary rounded-2xl px-4 py-3"
          >
            {CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c[settings.locale]}
              </option>
            ))}
          </select>
          <button
            onClick={confirm}
            className="w-full rounded-2xl bg-foreground text-background py-3 flex items-center justify-center gap-2"
          >
            <Check className="size-4" /> {t("receipts.confirm")}
          </button>
        </div>
      )}

      <h2 className="font-display font-semibold mt-6 mb-3">History</h2>
      {receipts.length === 0 ? (
        <div className="rounded-3xl bg-card border border-border p-8 text-center text-sm text-muted-foreground">
          {t("receipts.empty")}
        </div>
      ) : (
        <ul className="space-y-2">
          {receipts.map((r) => (
            <li
              key={r.id}
              className="rounded-2xl bg-card border border-border p-4 flex items-center justify-between"
            >
              <div>
                <div className="font-medium">{r.vendor}</div>
                <div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  {new Date(r.createdAt).toLocaleDateString()} · BTW {r.vatRate}%
                </div>
              </div>
              <div className="font-num">{fmtMoney(r.total, r.currency)}</div>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}

function Locked({ feature }: { feature: string }) {
  return (
    <div className="rounded-3xl bg-card border border-border p-8 text-center">
      <div className="text-3xl">🔒</div>
      <h2 className="font-display font-bold mt-3">{feature}</h2>
      <p className="text-sm text-muted-foreground mt-2">
        Beschikbaar vanaf Plus tier. Wijzig in instellingen.
      </p>
    </div>
  );
}
