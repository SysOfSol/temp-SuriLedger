import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  motion,
  useMotionValue,
  useTransform,
  animate,
  AnimatePresence,
  LayoutGroup,
} from "framer-motion";
import { AppShell } from "@/components/AppShell";
import { useT, fmtMoney } from "@/lib/i18n";
import { useLedger, totalsByCurrency, monthIncomeExpense, toSRD, CATEGORIES } from "@/lib/store";
import { useRecurring, recurringTotalsSRD } from "@/lib/recurring";
import { useIsMobile } from "@/hooks/use-mobile";
import { WidgetContainer } from "@/components/dashboard/WidgetContainer";
import { RadialBusinessHub } from "@/components/dashboard/business/RadialBusinessHub";
import { EffectiveRateWidget } from "@/components/dashboard/EffectiveRateWidget";
import { TransferForm } from "@/components/dashboard/business/TransferForm";
import { calculateCurrentDebtValuation } from "@/lib/debt-utils";
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  Plus,
  TrendingUp,
  TrendingDown,
  Zap,
  Radio,
  Bus,
  ShoppingCart,
  Home,
  Briefcase,
  Laptop,
  UtensilsCrossed,
  Car,
  Pill,
  MoreHorizontal,
  DollarSign,
  BarChart3,
  Users,
  Package,
  Activity,
  ArrowUpDown,
  LayoutGrid,
  Aperture,
  Repeat,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({ component: Dashboard });

// ─── Category icon + color maps ──────────────────────────────────────────────
// Built from the CATEGORIES array in store.ts — keeps icons in sync.
const CATEGORY_ICONS: Record<string, ({ className }: { className?: string }) => JSX.Element> =
  Object.fromEntries(CATEGORIES.map((c) => [c.key, c.icon]));

// ─── Animation variants ─────────────────────────────────────────────────────
// Used with Framer Motion: initial="hidden" animate="show" custom={delayIndex}
const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: i * 0.08,
      duration: 0.45,
      ease: [0.16, 1, 0.3, 1] as const,
    },
  }),
};

const CATEGORY_COLORS: Record<string, string> = {
  ebs:        "bg-yellow-100  border-yellow-200  text-yellow-900",
  telesur:    "bg-blue-100    border-blue-200    text-blue-900",
  bus:        "bg-orange-100  border-orange-200  text-orange-900",
  groceries:  "bg-green-100   border-green-200   text-green-900",
  rent:       "bg-slate-100   border-slate-200   text-slate-900",
  salary:     "bg-emerald-100 border-emerald-200 text-emerald-900",
  freelance:  "bg-violet-100  border-violet-200  text-violet-900",
  dining:     "bg-rose-100    border-rose-200    text-rose-900",
  transport:  "bg-sky-100     border-sky-200     text-sky-900",
  health:     "bg-teal-100    border-teal-200    text-teal-900",
  other:      "bg-card        border-border",
};


function DonutChart({
  segments,
  size = 140,
  thickness = 26,
}: {
  segments: { label: string; value: number; color: string; amount: number }[];
  size?: number;
  thickness?: number;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const r = (size - thickness) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;
  const total = segments.reduce((s, seg) => s + seg.value, 0);
  if (total === 0) return null;

  let cumulative = 0;
  const arcs = segments.map((seg) => {
    const fraction = seg.value / total;
    const offset = circumference * cumulative;
    const dash = circumference * fraction;
    const arc = { ...seg, offset, dash, fraction };
    cumulative += fraction;
    return arc;
  });

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="rotate-[-90deg]">
        {arcs.map((arc, i) => (
          <motion.circle
            key={i}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={arc.color}
            strokeWidth={thickness}
            strokeDasharray={`${arc.dash} ${circumference}`}
            strokeDashoffset={-arc.offset}
            strokeLinecap="round" // Modernere afwerking
            initial={{ strokeDasharray: "0 1000" }}
            animate={{ strokeDasharray: `${arc.dash} ${circumference}` }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(null)}
            className={`cursor-pointer transition-all ${hovered === i ? "opacity-100 scale-105" : "opacity-80"}`}
            style={{ transformOrigin: "center" }}
          />
        ))}
      </svg>
      {/* Tooltip in het midden (vervangt oude tekst) */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        {hovered !== null ? (
          <div className="text-center animate-in fade-in zoom-in duration-200">
            <div className="text-[10px] text-muted-foreground uppercase">{segments[hovered].label}</div>
            <div className="font-bold text-sm text-foreground">{fmtMoney(segments[hovered].amount, "SRD")}</div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ─── Mini sparkline bar chart ───────────────────────────────────────────────
export function SparkBars({ data, color = "#10b981" }: { data: number[]; color?: string }) {
  const max = Math.max(...data, 1);
  return (
    <div className="flex items-end gap-0.5 h-8">
      {data.map((v, i) => (
        <div
          key={i}
          className="flex-1 rounded-sm opacity-80"
          style={{ height: `${(v / max) * 100}%`, backgroundColor: color, minHeight: 2 }}
        />
      ))}
    </div>
  );
}

// ─── Animated number counter ─────────────────────────────────────────────────
export function CountUpRaw({
  value,
  decimals = 0,
}: {
  value: number;
  decimals?: number;
}) {
  const motionVal = useMotionValue(0);
  const rounded = useTransform(motionVal, (v) =>
    v.toFixed(decimals),
  );
  useEffect(() => {
    const controls = animate(motionVal, value, { duration: 1.2, ease: "easeOut" });
    return controls.stop;
  }, [value]);
  return <motion.span>{rounded}</motion.span>;
}

export function CountUp({
  value,
  currency,
}: {
  value: number;
  currency: string;
}) {
  const motionVal = useMotionValue(0);
  const [display, setDisplay] = useState(fmtMoney(0, currency));
  useEffect(() => {
    const controls = animate(motionVal, value, {
      duration: 1.5,
      ease: [0.16, 1, 0.3, 1], // Smooth premium ease
      onUpdate: (v) => setDisplay(fmtMoney(v, currency)),
    });
    return controls.stop;
  }, [value, currency]);

  return (
    <motion.span
      whileTap={{ scale: 0.97 }}
      className="font-num inline-block cursor-default select-none vantage-glow"
    >
      {display}
    </motion.span>
  );
}

// ─── Expanding Period Selector ──────────────────────────────────────────────
function ExpandingPeriodSelector({
  current,
  onSelect,
}: {
  current: PeriodKey;
  onSelect: (p: PeriodKey) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const isMobile = useIsMobile();

  const options: { key: PeriodKey; label: string }[] = [
    { key: "today", label: "Vandaag" },
    { key: "this_week", label: "Week" },
    { key: "this_month", label: "Maand" },
    { key: "this_year", label: "Jaar" },
  ];

  const currentLabel = options.find((o) => o.key === current)?.label || "Maand";

  return (
    <div className="relative flex items-center justify-end">
      <motion.div
        layout
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className={cn(
          "bg-muted p-1 flex items-center overflow-hidden border border-border/50 shadow-sm",
          isExpanded && isMobile ? "flex-col rounded-2xl absolute top-0 right-0 z-50 min-w-[14rem] max-w-[calc(100vw-2rem)]" : "rounded-full"
        )}
      >
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className={cn(
            "flex items-center gap-2 px-3 py-1.5 rounded-full transition-all cursor-pointer shrink-0",
            isExpanded && isMobile ? "w-full justify-between" : "",
            isExpanded && !isMobile ? "text-muted-foreground hover:text-foreground" : "bg-background text-foreground shadow-sm",
            isExpanded && isMobile ? "bg-background text-foreground" : ""
          )}
        >
          <div className="flex items-center gap-2">
            <Calendar className="size-3.5" />
            <AnimatePresence mode="wait">
              {(!isExpanded || isMobile) && (
                <motion.span
                  key="label"
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -4 }}
                  className="text-[11px] font-black uppercase tracking-wider whitespace-nowrap"
                >
                  {currentLabel}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
          {isExpanded && isMobile && <X className="size-3.5" />}
        </button>

        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={isMobile ? { height: 0, opacity: 0 } : { width: 0, opacity: 0 }}
              animate={isMobile ? { height: "auto", opacity: 1 } : { width: "auto", opacity: 1 }}
              exit={isMobile ? { height: 0, opacity: 0 } : { width: 0, opacity: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className={cn(
                "overflow-hidden",
                isMobile ? "w-full mt-2 px-1 pb-1" : "flex items-center gap-1 pr-1"
              )}
            >
              <div className={cn(
                isMobile ? "grid grid-cols-2 gap-1.5" : "flex items-center gap-1 ml-1 whitespace-nowrap"
              )}>
                {options.map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => {
                      onSelect(opt.key);
                      setIsExpanded(false);
                    }}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-[11px] font-black transition-all uppercase tracking-widest",
                      current === opt.key
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground hover:bg-background/50",
                      isMobile && "text-center w-full"
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
                {!isMobile && (
                  <button
                    onClick={() => setIsExpanded(false)}
                    className="p-1.5 text-muted-foreground hover:text-red-500 transition-colors ml-1"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

// ─── Main Dashboard component ───────────────────────────────────────────────
function Dashboard() {
  const { settings } = useLedger();

  // In zakelijke modus: toon ALLEEN de zakelijke dashboard (geen toggle)
  if (settings.isBusinessMode) {
    return (
      <AppShell>
        <BusinessDashboard />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PersonalDashboard />
    </AppShell>
  );
}

// ─── PERSONAL DASHBOARD ─────────────────────────────────────────────────────
function PersonalDashboard() {
  const t = useT();
  const { accounts, transactions, debts, settings } = useLedger();
  const recurringItems = useRecurring((s) => s.items);
  const [expanded, setExpanded] = useState(false);
  const [expandedWidget, setExpandedWidget] = useState<string | null>(null);

  const recurringItemsByCategory = useMemo(() => {
    const map: Record<string, typeof recurringItems> = {};
    for (const item of recurringItems) {
      if (!map[item.category]) map[item.category] = [];
      map[item.category].push(item);
    }
    return map;
  }, [recurringItems]);

  const relevantCategories = useMemo(() => {
    return CATEGORIES.filter((cat) => recurringItems.some((item) => item.category === cat.key));
  }, [recurringItems]);

  const { totals, cash, digital } = useMemo(
    () => totalsByCurrency(accounts, transactions, settings.isBusinessMode),
    [accounts, transactions, settings.isBusinessMode],
  );

  const totalSRD =
    (totals.SRD || 0) + (totals.USD || 0) * settings.usdRate + (totals.EUR || 0) * settings.eurRate;
  const cashTotalSRD =
    (cash.SRD || 0) + (cash.USD || 0) * settings.usdRate + (cash.EUR || 0) * settings.eurRate;
  const digitalTotalSRD =
    (digital.SRD || 0) +
    (digital.USD || 0) * settings.usdRate +
    (digital.EUR || 0) * settings.eurRate;

  const m = monthIncomeExpense(transactions, settings, settings.isBusinessMode);
  const ym = new Date().toISOString().slice(0, 7);

  const recurringThisMonth = useMemo(() => {
    const paidItems = recurringItems.filter((i) => i.paidThisMonth === ym);
    const unpaidItems = recurringItems.filter(
      (i) => i.paidThisMonth !== ym && i.type === "expense",
    );
    const paidTotals = recurringTotalsSRD(paidItems, settings);
    return {
      paidCount: paidItems.filter((i) => i.type === "expense").length,
      unpaidCount: unpaidItems.length,
      paidExpenseSRD: paidTotals.expense,
      totalExpenseSRD: recurringTotalsSRD(
        recurringItems.filter((i) => i.type === "expense"),
        settings,
      ).expense,
    };
  }, [recurringItems, ym, settings]);

  const debtStats = useMemo(() => {
    let totalProtected = 0;
    let totalOwedSRD = 0;
    for (const d of debts) {
      if (d.type === "LENT") {
        const rate =
          d.initialCurrency === "USD"
            ? settings.usdRate
            : d.initialCurrency === "EUR"
              ? settings.eurRate
              : 1;
        const valuation = calculateCurrentDebtValuation(d, rate);
        totalProtected += valuation.purchasingPowerProtectedSRD;
        totalOwedSRD += valuation.currentOwedSRD;
      }
    }
    return { totalProtected, totalOwedSRD };
  }, [debts, settings]);

  const recent = transactions.slice(0, 5);
  const catTotals: Record<string, number> = {};
  for (const tx of transactions) {
    if (tx.type !== "expense") continue;
    const txDate = new Date(tx.date).toISOString().slice(0, 7);
    if (txDate === ym) {
      catTotals[tx.category] =
        (catTotals[tx.category] || 0) + toSRD(tx.amount, tx.currency, settings);
    }
  }
  const hasData = transactions.length > 0 || accounts.length > 0;

  return (
    <>
      <motion.section
        initial="hidden"
        animate="show"
        custom={0}
        variants={fadeUp}
        onClick={() => setExpanded((v) => !v)}
        className="cursor-pointer select-none rounded-[2rem] bg-slate-900 text-slate-100 p-7 border border-white/5 shadow-2xl shadow-black/40 relative overflow-hidden group"
      >
        {/* Subtle Background Sparkline (Decorative) */}
        <div className="absolute inset-x-0 bottom-0 h-32 opacity-20 pointer-events-none overflow-hidden">
          <svg viewBox="0 0 400 100" className="w-full h-full preserve-3d">
            <motion.path
              d="M0,80 Q50,20 100,70 T200,40 T300,60 T400,30"
              fill="none"
              stroke="url(#gradient-emerald)"
              strokeWidth="2"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 2, ease: "easeInOut" }}
            />
            <defs>
              <linearGradient id="gradient-emerald" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0" />
                <stop offset="50%" stopColor="#10b981" stopOpacity="1" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.2" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div className="absolute inset-0 gold-halo opacity-20 pointer-events-none" />
        
        <div className="flex items-start justify-between relative z-10">
          <div>
            <div className="font-mono uppercase tracking-[0.25em] text-[10px] text-slate-400">
              {t("dash.totalBalance")}
            </div>
            <div className="font-num text-4xl md:text-5xl mt-4 font-semibold tracking-tight">
              <CountUp value={totalSRD} currency="SRD" />
            </div>
          </div>
          <div className="size-10 rounded-full bg-white/5 border border-white/10 grid place-items-center transition-transform group-hover:scale-110">
            <ChevronDown
              className={`size-5 text-slate-400 transition-transform duration-500 ${expanded ? "rotate-180" : ""}`}
            />
          </div>
        </div>

        <div className="mt-8 flex gap-3 relative z-10">
          <div className="flex-1 rounded-2xl bg-emerald-500/5 border border-emerald-500/10 px-5 py-4 backdrop-blur-sm">
            <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-emerald-400/60 mb-1">
              {t("dash.income")}
            </div>
            <div className="font-num text-lg font-bold text-emerald-400">+{fmtMoney(m.inc, "SRD")}</div>
          </div>
          <div className="flex-1 rounded-2xl bg-orange-500/5 border border-orange-500/10 px-5 py-4 backdrop-blur-sm">
            <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-orange-400/60 mb-1">
              {t("dash.expenses")}
            </div>
            <div className="font-num text-lg font-bold text-orange-400">−{fmtMoney(m.exp, "SRD")}</div>
          </div>
        </div>

        <div
          className={`grid transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${expanded ? "grid-rows-[1fr] opacity-100 mt-6 pt-6 border-t border-white/5" : "grid-rows-[0fr] opacity-0 mt-0"}`}
        >
          <div className="overflow-hidden">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-background/5 border border-background/10 p-4">
                <div className="font-mono text-[10px] uppercase tracking-widest text-background/50">
                  {t("dash.cash")}
                </div>
                <div className="font-num text-lg mt-2 text-background">
                  {fmtMoney(cashTotalSRD, "SRD")}
                </div>
              </div>
              <div className="rounded-2xl bg-background/5 border border-background/10 p-4">
                <div className="font-mono text-[10px] uppercase tracking-widest text-background/50">
                  {t("dash.digital")}
                </div>
                <div className="font-num text-lg mt-2 text-background">
                  {fmtMoney(digitalTotalSRD, "SRD")}
                </div>
              </div>
            </div>
            {recurringItems.length > 0 && (
              <div className="mt-2 rounded-2xl bg-orange/10 border border-orange/20 p-4">
                <div className="flex items-center justify-between">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-orange/80">
                    Vaste lasten
                  </div>
                  <div className="font-mono text-[9px] text-background/40">
                    {recurringThisMonth.paidCount}/
                    {recurringThisMonth.paidCount + recurringThisMonth.unpaidCount} betaald
                  </div>
                </div>
                <div className="flex items-end justify-between mt-2">
                  <div>
                    <div className="font-mono text-[9px] text-background/40 mb-0.5">Betaald</div>
                    <div className="font-num text-sm text-orange">
                      −{fmtMoney(recurringThisMonth.paidExpenseSRD, "SRD")}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-[9px] text-background/40 mb-0.5">
                      Totaal maand
                    </div>
                    <div className="font-num text-sm text-background/60">
                      −{fmtMoney(recurringThisMonth.totalExpenseSRD, "SRD")}
                    </div>
                  </div>
                </div>
                {recurringThisMonth.totalExpenseSRD > 0 && (
                  <div className="mt-2 h-1 rounded-full bg-background/10 overflow-hidden">
                    <div
                      className="h-full bg-orange/60 rounded-full transition-all duration-500"
                      style={{
                        width: `${Math.min(100, (recurringThisMonth.paidExpenseSRD / recurringThisMonth.totalExpenseSRD) * 100)}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </motion.section>

      {/* Category widgets */}
      {relevantCategories.length > 0 && (
        <motion.section
          initial="hidden"
          animate="show"
          custom={3}
          variants={fadeUp}
          className="mt-3"
        >
          <LayoutGroup>
            <div className="grid grid-cols-3 gap-3">
              {relevantCategories.map((cat) => (
                <CategoryWidget
                  key={cat.key}
                  category={cat}
                  recurring={recurringItemsByCategory[cat.key] || []}
                  totalSpend={catTotals[cat.key] || 0}
                  settings={settings}
                  isExpanded={expandedWidget === cat.key}
                  onToggle={() => setExpandedWidget((v) => (v === cat.key ? null : cat.key))}
                />
              ))}
            </div>
          </LayoutGroup>
        </motion.section>
      )}

      {/* Recente transacties */}
      <motion.section
        initial="hidden"
        animate="show"
        custom={6}
        variants={fadeUp}
        className="mt-3 rounded-3xl bg-card border border-border p-5"
      >
        <h2 className="font-display font-semibold mb-3">{t("dash.recent")}</h2>
        {recent.length === 0 ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            {hasData ? t("tx.empty") : "Geen boekingen."}
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {recent.map((tx) => {
              const cat = CATEGORIES.find((c) => c.key === tx.category);
              const Icon = CATEGORY_ICONS[tx.category] || MoreHorizontal;
              const sign = tx.type === "income" ? "+" : "−";
              return (
                <li key={tx.id} className="flex items-center gap-3 py-3">
                  <div className="size-9 rounded-2xl bg-secondary grid place-items-center text-muted-foreground">
                    <Icon className="size-4.5" />
                  </div>
                  <div className="flex-1 text-sm truncate">
                    {tx.note || cat?.[settings.locale] || tx.category}
                  </div>
                  <div
                    className={`font-num text-sm ${tx.type === "income" ? "text-emerald-600" : "text-orange"}`}
                  >
                    {sign}
                    {fmtMoney(tx.amount, tx.currency)}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </motion.section>
    </>
  );
}

// ─── BUSINESS DASHBOARD ──────────────────────────────────────────────────────
// Winstmarge formule: (Omzet - Kosten) / Omzet × 100
// Productwinst formule: (Verkoopprijs - Kostprijs) / Verkoopprijs × 100

const PRODUCT_PALETTE = [
  "#2563eb", // blue-600
  "#7c3aed", // violet-600
  "#059669", // emerald-600
  "#d97706", // amber-600
  "#dc2626", // red-600
  "#0891b2", // cyan-600
  "#7c2d12", // orange-900
  "#4f46e5", // indigo-600
];

type PeriodKey = "today" | "this_week" | "this_month" | "this_year";

function BusinessDashboard() {
  const { transactions, inventory, accounts, settings, updateSettings, customers } = useLedger();
  const [period, setPeriod] = useState<PeriodKey>("this_month");
  const [clientPeriod, setClientPeriod] = useState<"month" | "year">("month");
  const [activeWidgetId, setActiveWidgetId] = useState<string | null>(null);
  const [expandedWidget, setExpandedWidget] = useState<string | null>(null);
  
  const isMobile = useIsMobile();
  
  const baseOrder = useMemo(() => [
    "balance", "omzet", "kosten", "winst", "marge", "voorraad"
  ], []);

  const widgetOrder = useMemo(() => {
    if (!activeWidgetId || isMobile) return baseOrder;
    const currentIndex = baseOrder.indexOf(activeWidgetId);
    if (currentIndex === -1) return baseOrder;
    const rowStart = Math.floor(currentIndex / 3) * 3;
    const centerIndex = rowStart + 1;
    const next = [...baseOrder];
    const temp = next[centerIndex];
    next[centerIndex] = next[currentIndex];
    next[currentIndex] = temp;
    return next;
  }, [activeWidgetId, isMobile, baseOrder]);

  // Layout mode: default to 'radial' on desktop
  const layoutMode = settings.businessLayoutMode ?? "radial";
  const isRadial = !isMobile && layoutMode === "radial";

  // ── Period helpers ──────────────────────────────────────────────────────
  const now = new Date();
  const thisYm = now.toISOString().slice(0, 7); // "2025-06"

  function inPeriod(dateStr: string): boolean {
    const d = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const date = new Date(dateStr);
    date.setHours(0, 0, 0, 0);

    if (period === "today") {
      return date.getTime() === today.getTime();
    }
    if (period === "this_week") {
      const currentDay = today.getDay();
      const diff = today.getDate() - currentDay + (currentDay === 0 ? -6 : 1); // Monday
      const startOfWeek = new Date(today.setDate(diff));
      return date >= startOfWeek;
    }
    if (period === "this_month") return dateStr.slice(0, 7) === thisYm;
    if (period === "this_year") return d.getFullYear() === now.getFullYear();
    return true;
  }

  // ── Core financials ──────────────────────────────────────────────────────
  const bizTxs = useMemo(
    () => transactions.filter((t) => t.isBusiness && inPeriod(t.date)),
    [transactions, period],
  );

  const allBizTxs = useMemo(() => transactions.filter((t) => t.isBusiness), [transactions]);

  const totalOmzet = useMemo(
    () =>
      bizTxs
        .filter((t) => t.type === "income")
        .reduce((acc, t) => acc + toSRD(t.amount, t.currency, settings, t.exchangeRate), 0),
    [bizTxs, settings],
  );

  const totalKosten = useMemo(
    () =>
      bizTxs
        .filter((t) => t.type === "expense")
        .reduce((acc, t) => acc + toSRD(t.amount, t.currency, settings, t.exchangeRate), 0),
    [bizTxs, settings],
  );

  const nettoWinst = totalOmzet - totalKosten;
  const winstmarge = totalOmzet > 0 ? (nettoWinst / totalOmzet) * 100 : 0;

  // ── Zakelijk saldo (alle zakelijke rekeningen) ───────────────────────────
  const { totals, cash, digital } = useMemo(
    () => totalsByCurrency(accounts, transactions, settings.isBusinessMode),
    [accounts, transactions, settings.isBusinessMode],
  );
  const zakelijkSaldo =
    (totals.SRD || 0) + (totals.USD || 0) * settings.usdRate + (totals.EUR || 0) * settings.eurRate;

  const cashTotalSRD =
    (cash.SRD || 0) + (cash.USD || 0) * settings.usdRate + (cash.EUR || 0) * settings.eurRate;
  const digitalTotalSRD =
    (digital.SRD || 0) +
    (digital.USD || 0) * settings.usdRate +
    (digital.EUR || 0) * settings.eurRate;

  // ── Voorraadwaarde ───────────────────────────────────────────────────────
  const voorraadWaarde = useMemo(
    () =>
      inventory
        .filter((i) => i.isStockable)
        .reduce((acc, i) => acc + toSRD(i.stockCount * i.costPrice, i.currency, settings), 0),
    [inventory, settings],
  );

  // ── Product winstbijdrage per product (donut) ───────────────────────────────
  const productMarges = useMemo(() => {
    return inventory
      .filter((i) => i.price > 0 && i.costPrice >= 0)
      .map((item) => {
        const winstPerStuk = item.price - item.costPrice;
        const totaleWinstBijdrage = winstPerStuk * item.soldCount;
        const margePercentage = item.price > 0 ? (winstPerStuk / item.price) * 100 : 0;
        return { ...item, marge: margePercentage, totaleWinstBijdrage };
      })
      .sort((a, b) => b.totaleWinstBijdrage - a.totaleWinstBijdrage)
      .slice(0, 8);
  }, [inventory]);

  const donutSegments = useMemo(() => {
    const totalWinst = productMarges.reduce((s, p) => s + p.totaleWinstBijdrage, 0);
    if (totalWinst <= 0) {
      return productMarges.map((p, i) => ({
        label: p.name,
        value: 1,
        color: PRODUCT_PALETTE[i % PRODUCT_PALETTE.length],
        marge: p.marge,
      }));
    }
    return productMarges.map((p, i) => ({
      label: p.name,
      value: p.totaleWinstBijdrage,
      color: PRODUCT_PALETTE[i % PRODUCT_PALETTE.length],
      marge: p.marge,
    }));
  }, [productMarges]);

  // ── Klanten (op basis van tx.customerId) ───────────────────────────
  const clientData = useMemo(() => {
    const map: Record<string, number> = {};
    const periodTxs =
      clientPeriod === "month"
        ? allBizTxs.filter((t) => t.date.slice(0, 7) === thisYm && t.type === "income")
        : allBizTxs.filter(
            (t) => new Date(t.date).getFullYear() === now.getFullYear() && t.type === "income",
          );
    for (const t of periodTxs) {
      if (!t.customerId) continue; // Alleen transacties met een koppeling aan een klant
      
      const customer = customers.find((c) => c.id === t.customerId);
      if (!customer) continue;

      const key = customer.name;
      map[key] = (map[key] || 0) + toSRD(t.amount, t.currency, settings, t.exchangeRate);
    }
    return Object.entries(map)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [allBizTxs, clientPeriod, settings, thisYm, customers]);

  // ── Maandelijkse omzet (laatste 6 maanden, sparkline) ───────────────────
  const maandOmzet = useMemo(() => {
    const months: number[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = d.toISOString().slice(0, 7);
      const val = allBizTxs
        .filter((t) => t.type === "income" && t.date.slice(0, 7) === ym)
        .reduce((acc, t) => acc + toSRD(t.amount, t.currency, settings, t.exchangeRate), 0);
      months.push(val);
    }
    return months;
  }, [allBizTxs, settings]);

  // ── Recente zakelijke transacties ────────────────────────────────────────
  const recentBizTxs = allBizTxs.slice(0, 6);

  // ── Periode label ─────────────────────────────────────────────────────────
  const periodLabel: Record<PeriodKey, string> = {
    today: "Vandaag",
    this_week: "Deze week",
    this_month: "Deze maand",
    this_year: "Dit jaar",
  };

  // ── Winstmarge kleur ─────────────────────────────────────────────────────
  const margeColor =
    winstmarge >= 30 ? "text-emerald-600" : winstmarge >= 10 ? "text-amber-600" : "text-red-600";
  const margeBg =
    winstmarge >= 30
      ? "bg-emerald-50 border-emerald-100"
      : winstmarge >= 10
        ? "bg-amber-50 border-amber-100"
        : "bg-red-50 border-red-100";

  return (
    <div className="space-y-5">
      {/* ── Header met periode selector ───────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-foreground tracking-tight">
            Dashboard
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5 font-mono uppercase tracking-wider">
            {settings.isBusinessMode ? "Zakelijk" : "Persoonlijk"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ExpandingPeriodSelector current={period} onSelect={setPeriod} />
        </div>
      </div>

      {/* ── KPI rij 1: Saldo + Omzet + Kosten ───────────────────────────── */}
      <LayoutGroup>
        <div 
          className="grid gap-4 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] items-start"
          style={{ 
            gridTemplateColumns: isMobile ? "1fr" : (activeWidgetId ? "1fr 2.5fr 1fr" : "repeat(3, 1fr)"),
            gridTemplateRows: (!isMobile && activeWidgetId === "balance" && expandedWidget === "transfer") ? "min-content min-content auto" : undefined
          }}
        >
            {widgetOrder.map((id) => {
              const isActive = activeWidgetId === id;
              
              const handleWidgetClick = () => {
                if (isActive) {
                  setActiveWidgetId(null);
                  return;
                }
                
                setActiveWidgetId(id);
              };

              // --- WIDGET RENDERERS ---
              let WidgetContent = null;

              if (id === "balance") {
                const isTransferExpanded = expandedWidget === "transfer";
                WidgetContent = (
                  <div className={cn("flex flex-col gap-3 h-full")}>
                    {/* Winstmarge ThinMode (los van Saldokaart, erboven) */}
                    <AnimatePresence>
                      {isTransferExpanded && (
                        <motion.div
                          layoutId="widget-marge"
                          className={cn("rounded-2xl border p-4 flex items-center justify-between shrink-0 shadow-sm", margeBg)}
                        >
                          <div className="flex items-center gap-2">
                            <div className="size-7 rounded-lg bg-white/60 grid place-items-center">
                              <BarChart3 className="size-3.5 text-foreground/50" />
                            </div>
                            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-foreground/50">
                              Winstmarge
                            </div>
                          </div>
                          <div className={cn("font-num font-bold text-xl tabular-nums", margeColor)}>
                            <CountUpRaw value={winstmarge} decimals={1} />%
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div className={cn(
                      "rounded-2xl bg-foreground text-background p-6 md:p-8 relative overflow-hidden flex flex-col justify-between shadow-sm transition-all",
                      isTransferExpanded ? "min-h-[160px]" : "min-h-[160px] h-full"
                    )}>
                      <div
                        className="absolute inset-0 pointer-events-none opacity-10"
                        style={{
                          background: "radial-gradient(circle at 80% 20%, #2563eb 0%, transparent 60%)",
                        }}
                      />
                      <div>
                        <div className="flex items-center justify-between relative">
                          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-background/50">
                            Zakelijk Saldo
                          </div>
                          <div className="size-7 rounded-lg bg-white/10 grid place-items-center">
                            <DollarSign className="size-3.5 text-background/60" />
                          </div>
                        </div>
                        <div className="font-num text-3xl md:text-4xl font-semibold mt-3 tracking-tight">
                          <CountUp value={zakelijkSaldo} currency="SRD" />
                        </div>
                      </div>
        
                      {(isActive) && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4 pt-4 border-t border-white/10 space-y-2">
                          <div className="flex justify-between text-xs text-background/60">
                            <span>Cash</span>
                            <span className="font-num">{fmtMoney(cashTotalSRD, "SRD")}</span>
                          </div>

                          <div className="flex justify-center py-1">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedWidget(prev => prev === 'transfer' ? null : 'transfer');
                              }}
                              className={cn("p-1.5 rounded-full hover:bg-white/20 text-background transition", isTransferExpanded ? "bg-white/20" : "bg-white/10")}
                            >
                              <ArrowUpDown className="size-3" />
                            </button>
                          </div>

                          <AnimatePresence>
                            {isTransferExpanded && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="overflow-hidden"
                              >
                              <div className="p-3 bg-white/5 rounded-xl border border-white/10 mt-1 mb-2">
                                  <TransferForm onComplete={() => setExpandedWidget(null)} />
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>

                          <div className="flex justify-between text-xs text-background/60">
                            <span>Digitaal/Bank</span>
                            <span className="font-num">{fmtMoney(digitalTotalSRD, "SRD")}</span>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  </div>
                );
              }

              if (id === "omzet") {
                WidgetContent = (
                  <div className="rounded-[2rem] bg-slate-900/50 backdrop-blur-xl border border-white/5 p-6 md:p-8 min-h-[160px] h-full flex flex-col justify-between group overflow-hidden relative">
                    <div className="absolute inset-0 bg-emerald-500/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                    <div className="relative z-10">
                      <div className="flex items-center justify-between">
                        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-400/60">
                          Omzet
                        </div>
                        <div className="size-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 grid place-items-center shadow-[0_0_15px_rgba(16,185,129,0.1)]">
                          <TrendingUp className="size-4 text-emerald-400" />
                        </div>
                      </div>
                      <div className="font-num text-2xl md:text-3xl font-bold text-white mt-3 tracking-tight">
                        <CountUp value={totalOmzet} currency="SRD" />
                      </div>
                      <div className="font-mono text-[10px] text-slate-500 mt-2 uppercase tracking-widest">
                        {periodLabel[period]}
                      </div>
                    </div>
                    <div className="relative z-10 mt-4 h-1 rounded-full bg-white/5 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: totalOmzet > 0 ? "100%" : "0%" }}
                        className="h-full rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"
                      />
                    </div>
                  </div>
                );
              }

              if (id === "kosten") {
                WidgetContent = (
                  <div className="rounded-[2rem] bg-slate-900/50 backdrop-blur-xl border border-white/5 p-6 md:p-8 min-h-[160px] h-full flex flex-col justify-between group overflow-hidden relative">
                    <div className="absolute inset-0 bg-rose-500/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                    <div className="relative z-10">
                      <div className="flex items-center justify-between">
                        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-rose-400/60">
                          Kosten
                        </div>
                        <div className="size-8 rounded-xl bg-rose-500/10 border border-rose-500/20 grid place-items-center shadow-[0_0_15px_rgba(244,63,94,0.1)]">
                          <TrendingDown className="size-4 text-rose-400" />
                        </div>
                      </div>
                      <div className="font-num text-2xl md:text-3xl font-bold text-white mt-3 tracking-tight">
                        <CountUp value={totalKosten} currency="SRD" />
                      </div>
                      <div className="font-mono text-[10px] text-slate-500 mt-2 uppercase tracking-widest">
                        {periodLabel[period]}
                      </div>
                    </div>
                    <div className="relative z-10 mt-4 h-1 rounded-full bg-white/5 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: totalOmzet > 0 ? `${Math.min(100, (totalKosten / totalOmzet) * 100)}%` : "0%" }}
                        className="h-full rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]"
                      />
                    </div>
                  </div>
                );
              }

              if (id === "winst") {
                const isPositive = nettoWinst >= 0;
                WidgetContent = (
                  <div className={cn(
                    "rounded-[2rem] bg-slate-900/50 backdrop-blur-xl border border-white/5 p-6 md:p-8 min-h-[160px] h-full flex flex-col justify-between group overflow-hidden relative",
                  )}>
                    <div className={cn("absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none", isPositive ? "bg-emerald-500/5" : "bg-orange-500/5")} />
                    <div className="relative z-10">
                      <div className="flex items-center justify-between">
                        <div className={cn("font-mono text-[10px] uppercase tracking-[0.2em]", isPositive ? "text-emerald-400/60" : "text-orange-400/60")}>
                          Netto Winst
                        </div>
                        <div className={cn("size-8 rounded-xl border grid place-items-center shadow-sm", 
                          isPositive ? "bg-emerald-500/10 border-emerald-500/20" : "bg-orange-500/10 border-orange-500/20")}>
                          <Activity className={cn("size-4", isPositive ? "text-emerald-400" : "text-orange-400")} />
                        </div>
                      </div>
                      <div className={cn("font-num text-2xl md:text-3xl font-bold mt-3 tracking-tight", isPositive ? "text-emerald-400" : "text-orange-400")}>
                        {isPositive ? "+" : ""}
                        <CountUp value={nettoWinst} currency="SRD" />
                      </div>
                    </div>
                    <div className="relative z-10 font-mono text-[10px] mt-2 text-slate-500 uppercase tracking-widest">
                      Omzet − Kosten
                    </div>
                  </div>
                );
              }

              if (id === "marge") {
                if (expandedWidget === "transfer") {
                  return null;
                }
                
                WidgetContent = (
                  <div className={cn("rounded-[2rem] bg-slate-900/50 backdrop-blur-xl border border-white/5 p-6 md:p-8 min-h-[160px] h-full flex flex-col justify-between group overflow-hidden relative")}>
                    <div className="relative z-10">
                      <div className="flex items-center justify-between">
                        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">
                          Winstmarge
                        </div>
                        <div className="size-8 rounded-xl bg-white/5 border border-white/10 grid place-items-center">
                          <BarChart3 className="size-4 text-slate-400" />
                        </div>
                      </div>
                      <div className={cn("font-num text-3xl md:text-4xl font-bold mt-3 tabular-nums tracking-tight", 
                        winstmarge >= 30 ? "text-emerald-400" : winstmarge >= 10 ? "text-amber-400" : "text-rose-400")}>
                        <CountUpRaw value={winstmarge} decimals={1} />%
                      </div>
                    </div>
                    <div className="relative z-10">
                      <div className="mt-4 h-1.5 rounded-full bg-white/5 overflow-hidden">
                        <motion.div
                          className={cn("h-full rounded-full transition-all duration-1000 shadow-[0_0_8px_currentColor]", 
                            winstmarge >= 30 ? "bg-emerald-500" : winstmarge >= 10 ? "bg-amber-500" : "bg-rose-500")}
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.min(100, Math.max(0, winstmarge))}%` }}
                        />
                      </div>
                      <div className="flex justify-between mt-1.5">
                        <span className="font-mono text-[8px] text-rose-400/60 uppercase">Critical</span>
                        <span className="font-mono text-[8px] text-amber-500/60 uppercase">Healthy</span>
                        <span className="font-mono text-[8px] text-emerald-500/60 uppercase">Prime</span>
                      </div>
                    </div>
                  </div>
                );
              }

              if (id === "voorraad") {
                WidgetContent = (
                  <div className="rounded-[2rem] bg-slate-900/50 backdrop-blur-xl border border-white/5 p-6 md:p-8 min-h-[160px] h-full flex flex-col justify-between group overflow-hidden relative">
                    <div className="absolute inset-0 bg-violet-500/5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                    <div className="relative z-10">
                      <div className="flex items-center justify-between">
                        <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-violet-400/60">
                          Voorraadwaarde
                        </div>
                        <div className="size-8 rounded-xl bg-violet-500/10 border border-violet-500/20 grid place-items-center shadow-[0_0_15px_rgba(139,92,246,0.1)]">
                          <Package className="size-4 text-violet-400" />
                        </div>
                      </div>
                      <div className="font-num text-2xl md:text-3xl font-bold text-white mt-3 tracking-tight">
                        <CountUp value={voorraadWaarde} currency="SRD" />
                      </div>
                      <div className="font-mono text-[10px] text-slate-500 mt-2 uppercase tracking-widest">
                        {inventory.filter((i) => i.isStockable).length} Items in stock
                      </div>
                    </div>
                    <Link
                      to="/producten"
                      className="relative z-10 mt-4 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-violet-400 hover:text-violet-300 transition-colors cursor-pointer"
                    >
                      Management
                      <ArrowUpRight className="size-3" />
                    </Link>
                  </div>
                );
              }

              return (
                <WidgetContainer 
                  key={id}
                  widgetId={id}
                  isActive={isActive}
                  isMobile={isMobile}
                  onClick={handleWidgetClick}
                  className={cn(
                    id === "balance" ? "!shadow-none" : undefined,
                    id === "balance" && expandedWidget === "transfer" ? "row-span-3" : undefined
                  )}
                >
                  {WidgetContent}
                </WidgetContainer>
              );
            })}
          </div>
        </LayoutGroup>

      {/* ── Grafiek rij: Donut (product winstbijdrage) + Klanten wiel ───── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Product winstbijdrage donut */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="rounded-2xl bg-card border border-border p-5"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-semibold text-sm text-foreground">
                Winstbijdrage per Product
              </h3>
              <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                Op basis van verkoopprijs − kostprijs
              </p>
            </div>
          </div>

          {productMarges.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Package className="size-8 text-muted-foreground/30 mb-2" />
              <p className="text-xs text-muted-foreground">
                Voeg producten toe via het menu om winstanalyse te zien.
              </p>
              <Link
                to="/producten"
                className="mt-3 text-xs font-medium text-brand hover:underline cursor-pointer"
              >
                Producten beheren
              </Link>
            </div>
          ) : (
            <div className="flex items-center gap-5">
              {/* Donut */}
              <div className="relative shrink-0">
                <DonutChart segments={donutSegments} size={140} thickness={26} />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <div className="font-num text-lg font-bold text-foreground">
                    {productMarges.length}
                  </div>
                  <div className="font-mono text-[8px] text-muted-foreground uppercase tracking-widest">
                    prod.
                  </div>
                </div>
              </div>
              {/* Legenda */}
              <div className="flex-1 space-y-2 min-w-0">
                {donutSegments.slice(0, 6).map((seg, i) => {
                  const prod = productMarges[i];
                  return (
                    <div key={i} className="flex items-center gap-2 min-w-0">
                      <div
                        className="size-2 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-[11px] font-medium text-foreground truncate">
                          {seg.label}
                        </div>
                      </div>
                      <div className="text-[11px] font-mono text-muted-foreground shrink-0">
                        {((seg.value / donutSegments.reduce((s, x) => s + x.value, 0)) * 100).toFixed(0)}%
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>

        {/* Klantenwiel / Top klanten */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="rounded-2xl bg-card border border-border p-5"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-semibold text-sm text-foreground">Top Klanten</h3>
              <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                Omzetbijdrage op basis van notities
              </p>
            </div>
            <div className="flex gap-1 p-0.5 rounded-lg bg-muted">
              {(["month", "year"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setClientPeriod(p)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-[10px] font-medium transition-all cursor-pointer",
                    clientPeriod === p
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground",
                  )}
                >
                  {p === "month" ? "Maand" : "Jaar"}
                </button>
              ))}
            </div>
          </div>

          {clientData.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Users className="size-8 text-muted-foreground/30 mb-2" />
              <p className="text-xs text-muted-foreground">
                Boek zakelijke inkomsten met klantnaam in de notitie om klantdata te zien.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {clientData.map((client, i) => {
                const maxVal = clientData[0]?.value || 1;
                const pct = (client.value / maxVal) * 100;
                const colors = [
                  "bg-blue-500",
                  "bg-violet-500",
                  "bg-emerald-500",
                  "bg-amber-500",
                  "bg-cyan-500",
                  "bg-rose-500",
                ];
                return (
                  <div key={i} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={cn(
                            "size-1.5 rounded-full shrink-0",
                            colors[i % colors.length],
                          )}
                        />
                        <span className="text-xs font-medium text-foreground truncate max-w-[120px]">
                          {client.name}
                        </span>
                      </div>
                      <span className="font-num text-xs text-muted-foreground shrink-0 ml-2">
                        {fmtMoney(client.value, "SRD")}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <motion.div
                        className={cn("h-full rounded-full", colors[i % colors.length])}
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.7, delay: i * 0.07, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      </div>

      {/* ── Recente zakelijke transacties ───────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45 }}
        className="rounded-2xl bg-card border border-border p-5"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display font-semibold text-sm text-foreground">
            Recente Zakelijke Transacties
          </h3>
          <Link
            to="/transactions"
            className="text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer flex items-center gap-1"
          >
            Alles bekijken
            <ArrowUpRight className="size-3" />
          </Link>
        </div>

        {recentBizTxs.length === 0 ? (
          <div className="py-8 text-center">
            <ArrowUpDown className="size-6 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-xs text-muted-foreground">
              Nog geen zakelijke transacties. Markeer een boeking als zakelijk.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {recentBizTxs.map((t) => {
              const isIncome = t.type === "income";
              const isTransfer = t.type === "transfer";
              const isRestock = t.category === "material";
              const date = new Date(t.date);
              const dateStr = `${date.getDate().toString().padStart(2, "0")}/${(date.getMonth() + 1).toString().padStart(2, "0")}`;
              
              // Get account names for transfers
              const fromAcc = accounts.find(a => a.id === t.accountId)?.name || "Bron";
              const toAcc = accounts.find(a => a.id === t.toAccountId)?.name || "Doel";
              
              // Clean note: remove "POS: " and format price tag
              const cleanNote = (t.note || (isIncome ? "Inkomst" : isTransfer ? "Interne overboeking" : "Uitgave"))
                .replace("POS: ", "")
                .replace(/Vaste prijs: (.*?) @ koers (.*?)/g, "$1 @ $2");
              
              return (
                <div key={t.id} className="flex items-center gap-3 py-3">
                  <div
                    className={cn(
                      "size-8 rounded-xl grid place-items-center shrink-0",
                      isTransfer ? "bg-blue-50" : isRestock ? "bg-red-50" : isIncome ? "bg-emerald-50" : "bg-red-50",
                    )}
                  >
                    {isTransfer ? (
                      <Repeat className="size-3.5 text-blue-600" />
                    ) : isRestock ? (
                      <Package className="size-3.5 text-red-500" />
                    ) : isIncome ? (
                      <ArrowUpRight className="size-3.5 text-emerald-600" />
                    ) : (
                      <ArrowDownRight className="size-3.5 text-red-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-foreground truncate">
                      {isTransfer ? `${fromAcc} naar ${toAcc}` : cleanNote}
                    </div>
                    <div className="font-mono text-[10px] text-muted-foreground mt-0.5">
                      {dateStr}
                    </div>
                  </div>
                  <div
                    className={cn(
                      "font-num text-sm font-semibold shrink-0",
                      isTransfer ? "text-muted-foreground" : isIncome ? "text-emerald-600" : "text-red-500",
                    )}
                  >
                    {isTransfer ? "" : isIncome ? "+" : "−"}
                    {fmtMoney(t.amount, t.currency)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </motion.div>
    </div>
  );
}

// ─── Category widget (voor persoonlijk dashboard) ────────────────────────────
function CategoryWidget({
  category,
  recurring,
  totalSpend,
  settings,
  isExpanded,
  onToggle,
}: {
  category: (typeof CATEGORIES)[0];
  recurring: any[];
  totalSpend: number;
  settings: any;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const Icon = CATEGORY_ICONS[category.key] || MoreHorizontal;
  const colorClass = CATEGORY_COLORS[category.key] || "bg-card border-border";

  const ym = new Date().toISOString().slice(0, 7);
  const nextUp = recurring.find((i) => i.paidThisMonth !== ym);

  return (
    <motion.div
      layout
      onClick={onToggle}
      whileHover={{ y: isExpanded ? 0 : -4, scale: 1.01 }}
      whileTap={{ scale: 0.98 }}
      className={cn(
        "rounded-[2rem] p-5 border transition-all duration-300 cursor-pointer relative overflow-hidden flex flex-col justify-between group shadow-sm hover:shadow-xl",
        isExpanded ? "col-span-3 min-h-[180px] bg-slate-900 border-white/10" : "col-span-1 min-h-[140px] bg-card border-border/50",
      )}
    >
      {/* Background glow for active/expanded widgets */}
      {isExpanded && (
        <div className="absolute inset-0 pointer-events-none opacity-20" style={{ background: `radial-gradient(circle at 20% 20%, ${category.color || '#10b981'} 0%, transparent 70%)` }} />
      )}

      <div className="flex justify-between items-start relative z-10">
        <div className={cn(
          "size-11 rounded-2xl grid place-items-center backdrop-blur-md border transition-all duration-300",
          isExpanded ? "bg-white/10 border-white/20 text-white" : "bg-secondary/50 border-border/50 text-muted-foreground group-hover:bg-brand/10 group-hover:text-brand"
        )}>
          <Icon size={22} strokeWidth={isExpanded ? 2 : 1.5} />
        </div>
        {!isExpanded && nextUp && (
          <div className="font-mono text-[9px] uppercase tracking-[0.15em] px-2.5 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 shadow-sm">
            <Calendar size={10} strokeWidth={2.5} /> {nextUp.dueDay}
          </div>
        )}
      </div>

      <div className="mt-5 relative z-10">
        <div className={cn(
          "font-mono text-[10px] uppercase tracking-[0.2em]",
          isExpanded ? "text-slate-400" : "text-muted-foreground/60"
        )}>
          {category[settings.locale as "nl" | "en"]}
        </div>
        <div className={cn(
          "font-num text-xl font-bold mt-1 tracking-tight",
          isExpanded ? "text-white" : "text-foreground"
        )}>
          {fmtMoney(totalSpend, "SRD")}
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="mt-6 pt-6 border-t border-white/5 space-y-3 relative z-10"
          >
            <div className="space-y-2">
              {recurring.map((item) => {
                const isPaid = item.paidThisMonth === ym;
                return (
                  <div key={item.id} className="flex justify-between items-center text-xs">
                    <div className="flex items-center gap-2">
                      <div
                        className={`size-1.5 rounded-full ${isPaid ? "bg-emerald-500" : "bg-orange animate-pulse"}`}
                      />
                      <span className="opacity-70">{item.name}</span>
                    </div>
                    <span className="font-num font-medium">
                      {fmtMoney(item.amount, item.currency)}
                    </span>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
