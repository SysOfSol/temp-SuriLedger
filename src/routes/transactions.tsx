import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AppShell } from "@/components/AppShell";
import { QuickAddRecurring } from "@/components/QuickAddRecurring";
import { QuickAddOneOff } from "@/components/QuickAddOneOff";
import { RecurringHub } from "@/components/dashboard/business/RecurringHub";
import { fmtMoney } from "@/lib/i18n";
import { useLedger, CATEGORIES } from "@/lib/store";
import { useRecurring, recurringTotalsSRD, type RecurringItem } from "@/lib/recurring";
import {
  ArrowDownRight,
  ArrowUpRight,
  ArrowRightLeft,
  Calendar,
  Check,
  Pencil,
  Plus,
  Ban,
  History,
  ListChecks,
  MessageCircle,
  Landmark,
  Wallet,
  ShieldAlert,
  Users,
  Package,
} from "lucide-react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/transactions")({ component: TransactionPage });

type Tab = "recurring" | "daily";

function TransactionPage() {
  const navigate = useNavigate();
  // ── voidTransaction replaces removeTransaction ──────────────────────────
  const { transactions, accounts, settings, voidTransaction, customers = [] } = useLedger();
  const { items, remove, togglePaid } = useRecurring();
  const totals = useMemo(
    () => recurringTotalsSRD(items, { usdRate: settings.usdRate, eurRate: settings.eurRate }),
    [items, settings.usdRate, settings.eurRate],
  );

  const [activeTab, setActiveTab] = useState<Tab>("daily");
  const [editing, setEditing] = useState<RecurringItem | null>(null);
  const [open, setOpen] = useState(false);
  const [oneOffOpen, setOneOffOpen] = useState(false);
  const [bizHubOpen, setBizHubOpen] = useState(false);

  // ── Void confirmation dialog ────────────────────────────────────────────
  const [voidTarget, setVoidTarget] = useState<string | null>(null);

  const ym = new Date().toISOString().slice(0, 7);
  const today = new Date().getDate();

  const openNew    = () => { setEditing(null); setOpen(true); };
  const openEdit   = (it: RecurringItem) => { setEditing(it); setOpen(true); };
  const openOneOff = () => setOneOffOpen(true);
  const openBizHub = () => setBizHubOpen(true);

  const confirmVoid = async () => {
    if (!voidTarget) return;
    await voidTransaction(voidTarget, "Geannuleerd via transactieoverzicht");
    setVoidTarget(null);
  };

  return (
    <AppShell>
      <QuickAddRecurring open={open} onOpenChange={setOpen} editing={editing} />
      <QuickAddOneOff open={oneOffOpen} onOpenChange={setOneOffOpen} />

      <Drawer open={bizHubOpen} onOpenChange={setBizHubOpen}>
        <DrawerContent className="h-[95vh] md:h-[85vh]">
          <RecurringHub onOpenAdd={openNew} />
        </DrawerContent>
      </Drawer>

      {/* Void confirmation dialog */}
      <AlertDialog open={!!voidTarget} onOpenChange={(o) => !o && setVoidTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-destructive" />
              Transactie annuleren
            </AlertDialogTitle>
            <AlertDialogDescription>
              Deze transactie wordt gemarkeerd als <strong>VOID</strong> en een automatische
              terugboeking wordt aangemaakt. Dit kan niet ongedaan worden gemaakt.
              De originele transactie blijft zichtbaar in het auditlogboek.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuleren</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmVoid}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Ja, annuleer transactie
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Transacties</h1>
          <p className="text-xs text-muted-foreground mt-1">
            Beheer je vaste lasten en bekijk je dagelijkse uitgaven.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={settings.isBusinessMode ? openBizHub : openNew}
            className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 rounded-full bg-brand/10 text-brand px-4 py-2.5 text-sm font-medium hover:bg-brand/20 transition"
          >
            <ListChecks className="size-4" /> Vaste post
          </button>
          <button
            onClick={openOneOff}
            className="flex-1 md:flex-none inline-flex items-center justify-center gap-2 rounded-full bg-brand text-primary-foreground px-4 py-2.5 text-sm font-medium shadow-lg shadow-brand/20 hover:brightness-110 transition"
          >
            <Plus className="size-4" />
            {settings.isBusinessMode ? "Losse boeking" : "Nieuwe boeking"}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex p-1 rounded-2xl bg-muted mb-6">
        <button
          onClick={() => setActiveTab("recurring")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition ${activeTab === "recurring" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
        >
          <ListChecks className="size-4" /> Vaste posten
        </button>
        <button
          onClick={() => setActiveTab("daily")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition ${activeTab === "daily" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
        >
          <History className="size-4" /> Losse boekingen
        </button>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === "recurring" ? (
          <motion.div
            key="recurring-tab-content"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="h-full"
          >
            {settings.isBusinessMode ? (
              <div className="bg-card border border-border rounded-3xl overflow-hidden min-h-[500px]">
                <RecurringHub onOpenAdd={openNew} />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2 mb-6">
                  <TotalCard label="Inkomst/mnd" value={totals.income} tone="income" />
                  <TotalCard label="Uitgave/mnd" value={totals.expense} tone="expense" />
                  <TotalCard label="Netto" value={totals.net} tone={totals.net >= 0 ? "income" : "expense"} />
                </div>

                {items.length === 0 ? (
                  <EmptyState
                    icon="📋"
                    title="Nog geen vaste lasten"
                    description="Voeg je huur, internet, salaris en abonnementen toe."
                    actionLabel="Eerste post toevoegen"
                    onAction={openNew}
                  />
                ) : (
                  <ul className="space-y-2">
                    {[...items].sort((a, b) => a.dueDay - b.dueDay).map((it) => {
                      const cat = CATEGORIES.find((c) => c.key === it.category) ?? CATEGORIES[CATEGORIES.length - 1];
                      const isIncome = it.type === "income";
                      const paid = it.paidThisMonth === ym;
                      const overdue = !paid && !isIncome && it.dueDay < today;
                      return (
                        <motion.li
                          key={it.id}
                          layout
                          className={`group rounded-2xl border bg-card p-3 flex items-center gap-3 transition-all hover:border-brand/30 ${paid ? "opacity-60" : ""}`}
                        >
                          <div
                            onClick={() => togglePaid(it.id)}
                            className={`size-10 rounded-xl grid place-items-center cursor-pointer transition-colors ${paid ? "bg-emerald-500 text-white" : overdue ? "bg-orange/10 text-orange" : "bg-secondary text-muted-foreground"}`}
                          >
                            {paid ? <Check className="size-5" /> : <cat.icon className="size-5" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm truncate">{it.name}</span>
                              {overdue && (
                                <span className="font-mono text-[8px] uppercase tracking-widest px-1.5 py-0.5 rounded-full bg-orange/15 text-orange">
                                  Overdue
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-mono mt-0.5">
                              <Calendar className="size-3" />
                              <span>dag {it.dueDay}</span>
                              <span>·</span>
                              <span className="uppercase tracking-wider">{cat.nl}</span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className={`font-num text-sm tabular-nums ${isIncome ? "text-emerald-600" : "text-orange"}`}>
                              {isIncome ? "+" : "−"}{fmtMoney(it.amount, it.currency)}
                            </div>
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition">
                            <button onClick={() => openEdit(it)} className="size-8 grid place-items-center rounded-lg hover:bg-accent text-muted-foreground">
                              <Pencil className="size-3.5" />
                            </button>
                            <button onClick={() => remove(it.id)} className="size-8 grid place-items-center rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive">
                              <Ban className="size-3.5" />
                            </button>
                          </div>
                        </motion.li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="daily-tab-content"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {transactions.length === 0 ? (
              <EmptyState
                icon="💸"
                title="Nog geen losse boekingen"
                description="Begin met het bijhouden van je dagelijkse uitgaven."
                actionLabel="Eerste boeking maken"
                onAction={() => navigate({ to: "/transactions/new" })}
              />
            ) : (
              <ul className="space-y-2">
                {transactions.map((tx) => {
                  const isVoided = !!(tx as any)._voided;
                  const cat = CATEGORIES.find((c) => c.key === tx.category) ?? CATEGORIES[CATEGORIES.length - 1];
                  const isIncome = tx.type === "income";
                  const isTransfer = tx.type === "transfer";
                  const account = accounts.find((a) => a.id === tx.accountId);
                  const toAccount = tx.toAccountId ? accounts.find((a) => a.id === tx.toAccountId) : null;
                  const customer = tx.customerId ? customers.find((c) => c.id === tx.customerId) : null;

                  return (
                    <motion.li
                      key={tx.id}
                      layout
                      className={[
                        "group flex items-center gap-3 py-2.5 px-3 border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-all relative",
                        isVoided ? "opacity-50 grayscale border-l-2 border-l-slate-300" : 
                        isIncome ? "border-l-2 border-l-emerald-500" : 
                        isTransfer ? "border-l-2 border-l-blue-500" : 
                        "border-l-2 border-l-orange-500",
                      ].join(" ")}
                    >
                      {/* Directional Icon Badge */}
                      <div className={`size-8 rounded-full flex items-center justify-center shrink-0 shadow-sm ${
                        isVoided ? "bg-slate-100 text-slate-400" : 
                        isIncome ? "bg-emerald-50 text-emerald-600" : 
                        isTransfer ? "bg-blue-50 text-blue-600" : 
                        "bg-orange-50 text-orange-600"
                      }`}>
                        {isVoided ? <Ban className="size-4" /> : 
                         isIncome ? <ArrowUpRight className="size-4 stroke-[3]" /> : 
                         isTransfer ? <ArrowRightLeft className="size-4 stroke-[3]" /> : 
                         <ArrowDownRight className="size-4 stroke-[3]" />}
                      </div>

                      {/* Info Body - Detailed & Structured */}
                      <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-[2.5fr_1fr_1fr] gap-x-4 gap-y-0.5 items-center">
                        {/* Note & Meta */}
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-2">
                            <span className={`text-[13px] font-black tracking-tight truncate ${isVoided ? "line-through text-slate-400" : "text-slate-900 dark:text-slate-100"}`}>
                              {tx.note || cat.nl}
                            </span>
                            {tx.vatRate !== undefined && tx.vatRate > 0 && (
                              <span className="text-[7px] font-black tracking-tighter uppercase px-1 rounded bg-blue-50 text-blue-600 border border-blue-100/50">
                                %{tx.vatRate}
                              </span>
                            )}
                          </div>
                          
                          {/* THE DETAIL SECTION: [qty]x [orig_price] @ [rate] */}
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-muted-foreground font-semibold">
                            <span className="text-slate-400 font-mono">{new Date(tx.date).toLocaleDateString("nl-SR", { day: '2-digit', month: '2-digit' })}</span>
                            <span className="w-1 h-1 rounded-full bg-slate-200" />
                            
                            {/* Product Detail Logic */}
                            {(tx.quantity !== undefined && (tx.quantity > 1 || tx.productId)) && (
                              <>
                                <span className="text-brand flex items-center gap-1">
                                  {tx.quantity}x
                                  {tx.currency !== "SRD" && tx.exchangeRate && (
                                    <span className="text-slate-400 font-normal italic">
                                      ({tx.currency} {(tx.amount / (tx.quantity || 1)).toFixed(2)} @ {tx.exchangeRate.toFixed(2)})
                                    </span>
                                  )}
                                </span>
                                <span className="w-1 h-1 rounded-full bg-slate-200" />
                              </>
                            )}

                            <span className="uppercase tracking-widest text-[9px] font-black text-slate-400/80">{cat.nl}</span>
                          </div>
                        </div>

                        {/* Account Info - Desktop only inline */}
                        <div className="hidden md:flex items-center gap-1.5 text-[11px] text-slate-500 font-mono font-bold">
                          <Landmark className="size-3 opacity-40" />
                          <span className="truncate">{account?.name || "???"}</span>
                          {isTransfer && toAccount && (
                            <span className="text-blue-500 opacity-60 flex items-center">
                              → <span className="ml-1 text-slate-500">{toAccount.name}</span>
                            </span>
                          )}
                        </div>

                        {/* Tags / Customer - Compact */}
                        <div className="hidden md:flex items-center justify-end gap-2 pr-4">
                          {customer && (
                              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/50 shadow-sm shrink-0">
                                <Users className="size-2.5 text-brand/70" />
                                <span className="text-[9px] font-black text-slate-600 dark:text-slate-400 truncate max-w-[80px] uppercase tracking-tighter">{customer.name}</span>
                              </div>
                            )}
                        </div>
                      </div>

                      {/* Amount & Actions */}
                      <div className="text-right flex items-center gap-4 shrink-0 pr-1">
                        <div className="flex flex-col items-end">
                          <div className={`font-num text-[14px] font-black tracking-tight ${isVoided ? "text-slate-300 line-through" : isIncome ? "text-emerald-600" : isTransfer ? "text-blue-600" : "text-orange-600"}`}>
                            {isIncome ? "+" : isTransfer ? "" : "−"}{fmtMoney(tx.amount, tx.currency)}
                          </div>
                          {/* If not SRD, show the total in SRD as reference */}
                          {tx.currency !== "SRD" && tx.exchangeRate && (
                            <span className="text-[9px] font-mono font-bold text-slate-400/80">
                              ≈ {fmtMoney(tx.amount * tx.exchangeRate, "SRD")}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-background/80 backdrop-blur-sm rounded-lg p-0.5 border border-slate-100 shadow-sm">
                          {customer?.whatsApp && !isVoided && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                const msg = `Dag ${customer.name}, hierbij een bevestiging van de betaling van ${fmtMoney(tx.amount, tx.currency)} voor ${tx.note || "producten"}. Bedankt!`;
                                window.open(`https://wa.me/${customer.whatsApp?.replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`);
                              }}
                              className="p-1.5 text-emerald-500 hover:bg-emerald-50 rounded-md transition-colors"
                            >
                              <MessageCircle className="size-3.5" />
                            </button>
                          )}
                          {!isVoided && (
                            <button
                              onClick={() => setVoidTarget(tx.id)}
                              className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-colors"
                              title="Annuleren"
                            >
                              <Ban className="size-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function TotalCard({ label, value, tone }: { label: string; value: number; tone: "income" | "expense" }) {
  return (
    <div className="bg-card border border-border p-3 rounded-2xl">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">{label}</div>
      <div className={`font-num text-sm font-bold ${tone === "income" ? "text-emerald-600" : "text-orange"}`}>
        {fmtMoney(value, "SRD")}
      </div>
    </div>
  );
}

function EmptyState({ icon, title, description, actionLabel, onAction }: {
  icon: string; title: string; description: string; actionLabel: string; onAction: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center bg-card border border-dashed border-border rounded-3xl">
      <div className="text-4xl mb-4">{icon}</div>
      <h3 className="font-bold mb-1">{title}</h3>
      <p className="text-xs text-muted-foreground mb-6 max-w-[200px]">{description}</p>
      <button
        onClick={onAction}
        className="inline-flex items-center gap-2 rounded-full bg-brand text-primary-foreground px-5 py-2 text-sm font-medium shadow-lg shadow-brand/20 hover:brightness-110 transition"
      >
        <Plus className="size-4" />{actionLabel}
      </button>
    </div>
  );
}
