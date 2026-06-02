import React, { useState, useEffect, useMemo } from "react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { useLedger } from "@/lib/store";
import { useRecurring, type RecurringItem, type RecurringType, type Frequency } from "@/lib/recurring";
import { getCategoriesForSector, ALL_BUSINESS_CATEGORIES } from "@/lib/engine/categories";
import type { CategoryKey, Currency } from "@/lib/types";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Wallet,
  Zap,
  Info,
  ChevronDown,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing?: RecurringItem | null;
}

export function QuickAddRecurring({ open, onOpenChange, editing }: Props) {
  const { accounts, settings } = useLedger();
  const { add, update } = useRecurring();

  const [type, setType] = useState<RecurringType>("expense");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>("SRD");
  const [frequency, setFrequency] = useState<Frequency>("monthly");
  const [dueDay, setDueDay] = useState(1);
  const [dueMonth, setDueMonth] = useState(0);
  const [category, setCategory] = useState<CategoryKey>("other");
  const [accountId, setAccountId] = useState("");
  const [autoPay, setAutoPay] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "digital">("digital");

  const availableCategories = useMemo(() => {
    if (!settings.isBusinessMode) {
      // Basic categories for personal mode
      return ALL_BUSINESS_CATEGORIES.slice(0, 8);
    }
    return getCategoriesForSector(settings.businessSector || "services");
  }, [settings.isBusinessMode, settings.businessSector]);

  useEffect(() => {
    if (editing) {
      setType(editing.type);
      setName(editing.name);
      setAmount(String(editing.amount));
      setCurrency(editing.currency);
      setDueDay(editing.dueDay);
      setCategory(editing.category);
      setAccountId(editing.accountId ?? "");
      setAutoPay(editing.autoPay ?? true);
      setPaymentMethod(editing.paymentMethod ?? "digital");
    } else if (open) {
      setName("");
      setAmount("");
      setCurrency("SRD");
      setDueDay(1);
      setCategory(availableCategories[0]?.key || "other");
      setAccountId(accounts[0]?.id ?? "");
      setAutoPay(true);
      setPaymentMethod("digital");
    }
  }, [editing, open, accounts, availableCategories]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amount);
    if (!name.trim() || !amt || amt <= 0) return;

    const payload = {
      name: name.trim(),
      amount: amt,
      currency,
      frequency,
      dueDay,
      dueMonth: frequency === "yearly" ? dueMonth : undefined,
      category,
      type,
      accountId: accountId || undefined,
      autoPay,
      paymentMethod,
    };

    if (editing) update(editing.id, payload);
    else add(payload);
    onOpenChange(false);
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[96vh] bg-background">
        <div className="mx-auto w-12 h-1.5 bg-muted rounded-full mt-3 mb-2" />

        <DrawerHeader className="text-left px-6">
          <DrawerTitle className="text-2xl font-black tracking-tight">
            {editing ? "Vaste last bewerken" : "Nieuwe vaste post"}
          </DrawerTitle>
          <p className="text-sm text-muted-foreground">
            Stel je terugkerende {type === "expense" ? "uitgaven" : "inkomsten"} in voor een gezonde
            cashflow.
          </p>
        </DrawerHeader>

        <form onSubmit={submit} className="px-6 pb-10 space-y-6 overflow-y-auto scrollbar-none">
          {/* Type Selector */}
          <div className="flex p-1.5 bg-secondary rounded-2xl">
            <button
              type="button"
              onClick={() => setType("expense")}
              className={cn(
                "flex-1 py-3 rounded-xl flex items-center justify-center gap-2 font-bold text-xs uppercase tracking-widest transition-all",
                type === "expense"
                  ? "bg-background text-orange shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <ArrowDownRight className="size-4" /> Uitgave
            </button>
            <button
              type="button"
              onClick={() => setType("income")}
              className={cn(
                "flex-1 py-3 rounded-xl flex items-center justify-center gap-2 font-bold text-xs uppercase tracking-widest transition-all",
                type === "income"
                  ? "bg-background text-emerald-600 shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <ArrowUpRight className="size-4" /> Inkomst
            </button>
          </div>

          <div className="space-y-4">
            {/* Name Input */}
            <div className="relative group">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="bv. Huur, Telesur, Salaris"
                className="w-full bg-secondary/50 border-2 border-transparent focus:border-brand/20 focus:bg-background rounded-3xl px-5 py-4 outline-none transition-all font-medium text-lg placeholder:text-muted-foreground/40"
              />
              <div className="absolute right-5 top-1/2 -translate-y-1/2 text-[10px] font-bold uppercase tracking-tighter text-muted-foreground/30 pointer-events-none group-focus-within:opacity-0 transition-opacity">
                Omschrijving
              </div>
            </div>

            {/* Amount Section */}
            <div className="flex gap-3">
              <div className="flex-1 relative group">
                <input
                  required
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-secondary/50 border-2 border-transparent focus:border-brand/20 focus:bg-background rounded-3xl px-5 py-5 outline-none transition-all font-num text-3xl font-black tabular-nums"
                />
                <div className="absolute left-5 top-2 text-[9px] font-bold uppercase tracking-widest text-brand/60">
                  Bedrag per maand
                </div>
              </div>
              <div className="w-24 relative">
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as Currency)}
                  className="w-full h-full bg-secondary/50 border-2 border-transparent focus:border-brand/20 rounded-3xl px-4 appearance-none font-mono font-bold text-center"
                >
                  <option>SRD</option>
                  <option>USD</option>
                  <option>EUR</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 size-3 text-muted-foreground pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Account selection */}
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground px-1">
              Betaalrekening
            </label>
            <div className="grid grid-cols-1 gap-2">
              {accounts.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAccountId(a.id)}
                  className={cn(
                    "flex items-center justify-between p-4 rounded-2xl border-2 transition-all text-left",
                    accountId === a.id
                      ? "border-brand bg-brand/5"
                      : "border-transparent bg-secondary/50 hover:bg-secondary",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        "size-8 rounded-lg grid place-items-center",
                        accountId === a.id
                          ? "bg-brand text-white"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Wallet className="size-4" />
                    </div>
                    <div>
                      <div className="font-bold text-xs">{a.name}</div>
                      <div className="text-[10px] text-muted-foreground font-mono">
                        {a.currency}
                      </div>
                    </div>
                  </div>
                  {accountId === a.id && <Check className="size-4 text-brand" />}
                </button>
              ))}
            </div>
          </div>

          {/* Frequency Selector */}
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground px-1">
              Frequentie
            </label>
            <div className="flex p-1.5 bg-secondary rounded-2xl">
              {(["weekly", "monthly", "yearly"] as Frequency[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFrequency(f)}
                  className={cn(
                    "flex-1 py-2 rounded-xl font-bold text-[10px] uppercase tracking-widest transition-all",
                    frequency === f
                      ? "bg-background text-brand shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {f === "weekly" ? "Wekelijks" : f === "monthly" ? "Maandelijks" : "Jaarlijks"}
                </button>
              ))}
            </div>
          </div>

          {/* Due Day/Month Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Betaaldatum
              </label>
              <span className="text-xs font-bold text-brand">
                {frequency === "weekly"
                  ? `Dag ${dueDay}`
                  : frequency === "monthly"
                  ? `Elke ${dueDay}e dag`
                  : `${dueDay}e van de ${
                      [
                        "januari",
                        "februari",
                        "maart",
                        "april",
                        "mei",
                        "juni",
                        "juli",
                        "augustus",
                        "september",
                        "oktober",
                        "november",
                        "december",
                      ][dueMonth]
                    }`}
              </span>
            </div>
            
            <div className="flex items-center gap-4 bg-secondary/50 p-4 rounded-3xl">
              <Calendar className="size-5 text-muted-foreground shrink-0" />
              {frequency === "yearly" && (
                <select
                  value={dueMonth}
                  onChange={(e) => setDueMonth(parseInt(e.target.value))}
                  className="bg-secondary/50 rounded-2xl px-3 py-2 text-xs font-black uppercase tracking-widest text-brand outline-none cursor-pointer hover:bg-secondary transition-colors"
                >
                  {[
                    "Jan", "Feb", "Mrt", "Apr", "Mei", "Jun", 
                    "Jul", "Aug", "Sep", "Okt", "Nov", "Dec"
                  ].map((m, i) => (
                    <option key={m} value={i}>
                      {m}
                    </option>
                  ))}
                </select>
              )}
              <input
                type="range"
                min={1}
                max={frequency === "weekly" ? 7 : 28}
                value={dueDay}
                onChange={(e) => setDueDay(parseInt(e.target.value))}
                className="flex-1 accent-brand h-1.5"
              />
            </div>
          </div>

          {/* Category Picker */}
          <div className="space-y-3">
            <label className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground px-1">
              Categorie
            </label>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {availableCategories.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCategory(c.key)}
                  className={cn(
                    "flex flex-col items-center gap-2 p-3 rounded-2xl border-2 transition-all group",
                    category === c.key
                      ? "border-brand bg-brand/5 shadow-sm"
                      : "border-transparent bg-secondary/30 hover:bg-secondary/50",
                  )}
                >
                  <div
                    className={cn(
                      "size-9 rounded-xl grid place-items-center transition-colors",
                      category === c.key
                        ? "bg-brand text-white"
                        : "bg-muted text-muted-foreground group-hover:bg-muted/80",
                    )}
                  >
                    <c.icon className="size-5" />
                  </div>
                  <span
                    className={cn(
                      "text-[8px] font-bold uppercase tracking-tighter text-center leading-tight truncate w-full",
                      category === c.key ? "text-brand" : "text-muted-foreground",
                    )}
                  >
                    {c.nl}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Smart Features */}
          <div className="grid grid-cols-1 gap-3">
            <button
              type="button"
              onClick={() => setAutoPay(!autoPay)}
              className={cn(
                "flex items-center justify-between p-4 rounded-3xl border-2 transition-all text-left",
                autoPay
                  ? "border-emerald-500/30 bg-emerald-50/50"
                  : "border-transparent bg-secondary/50",
              )}
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "size-10 rounded-2xl grid place-items-center",
                    autoPay
                      ? "bg-emerald-500 text-white shadow-lg shadow-emerald-200"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  <Zap className="size-5" />
                </div>
                <div>
                  <div className="font-bold text-sm">Smart Autopay</div>
                  <div className="text-[10px] text-muted-foreground">
                    Boeking automatisch klaarzetten
                  </div>
                </div>
              </div>
              <div
                className={cn(
                  "w-12 h-6 rounded-full relative transition-colors",
                  autoPay ? "bg-emerald-500" : "bg-muted",
                )}
              >
                <div
                  className={cn(
                    "absolute top-1 size-4 rounded-full bg-white transition-all shadow-sm",
                    autoPay ? "left-7" : "left-1",
                  )}
                />
              </div>
            </button>

            <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-100 flex gap-3">
              <Info className="size-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-[10px] text-amber-700 leading-normal">
                Vaste posten worden elke maand op de gekozen dag klaargezet in je{" "}
                <strong>Review Queue</strong> voor definitieve goedkeuring.
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="flex-1 py-4 rounded-2xl font-bold text-sm text-muted-foreground hover:bg-secondary transition"
            >
              Annuleren
            </button>
            <button
              type="submit"
              className="flex-[2] py-4 rounded-2xl bg-brand text-primary-foreground font-black text-sm uppercase tracking-[0.15em] shadow-xl shadow-brand/20 hover:brightness-110 active:scale-[0.98] transition-all"
            >
              {editing ? "Bijwerken" : "Activeer Post"}
            </button>
          </div>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
