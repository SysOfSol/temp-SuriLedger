import { Link, useLocation } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Receipt,
  Sparkles,
  BarChart3,
  Settings as SettingsIcon,
  Wallet,
  PanelLeft,
  Plus,
  Package,
  Users,
  Zap,
  ShieldCheck,
} from "lucide-react";
import type { ReactNode } from "react";
import { useState, useEffect } from "react";
import { useT } from "@/lib/i18n";
import { useLedger } from "@/lib/store";
import { cn } from "@/lib/utils";
import { RateWidgetCompact } from "@/components/RateWidgetCompact";
import { QuickAddRecurring } from "@/components/QuickAddRecurring";
import { QuickActionMenu } from "@/components/QuickActionMenu";
import { RecurringHub } from "@/components/dashboard/business/RecurringHub";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { motion, AnimatePresence } from "framer-motion";

const TierBadge = ({ tier, display }: { tier: string; display: string }) => {
  const config = {
    free: {
      icon: Wallet,
      color: "text-slate-500",
      dot: "bg-slate-400",
      bg: "bg-gradient-to-b from-slate-50 to-slate-100/50 border-slate-200/60 dark:from-slate-900/40 dark:to-slate-950/40 dark:border-slate-800/60",
      glow: "shadow-[inset_0_1px_1px_rgba(255,255,255,0.6),0_1px_2px_rgba(0,0,0,0.05)]",
    },
    plus: {
      icon: Sparkles,
      color: "text-blue-600 dark:text-blue-400",
      dot: "bg-blue-500",
      bg: "bg-gradient-to-b from-blue-50 to-blue-100/30 border-blue-200/50 dark:from-blue-900/20 dark:to-blue-950/20 dark:border-blue-800/50",
      glow: "shadow-[inset_0_1px_1px_rgba(255,255,255,0.8),0_0_12px_-3px_rgba(59,130,246,0.3)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_0_15px_-5px_rgba(59,130,246,0.4)]",
    },
    growth: {
      icon: Zap,
      color: "text-emerald-600 dark:text-emerald-400",
      dot: "bg-emerald-500",
      bg: "bg-gradient-to-b from-emerald-50 to-emerald-100/30 border-emerald-200/50 dark:from-emerald-900/20 dark:to-emerald-950/20 dark:border-emerald-800/50",
      glow: "shadow-[inset_0_1px_1px_rgba(255,255,255,0.8),0_0_12px_-3px_rgba(16,185,129,0.3)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_0_15px_-5px_rgba(16,185,129,0.4)]",
    },
    corporate: {
      icon: ShieldCheck,
      color: "text-slate-200",
      dot: "bg-slate-400",
      bg: "bg-gradient-to-b from-slate-800 to-slate-950 border-slate-700/50",
      glow: "shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_4px_12px_-2px_rgba(0,0,0,0.4)]",
    },
  };

  const item = config[tier as keyof typeof config] || config.free;
  const Icon = item.icon;

  return (
    <div
      className={cn(
        "group flex items-center gap-1.5 pl-2 pr-3 py-1 rounded-full border text-[8.5px] font-black uppercase tracking-[0.12em] transition-all duration-500 hover:scale-[1.03] hover:brightness-105 cursor-default select-none",
        item.bg,
        item.glow
      )}
    >
      <div className="relative flex items-center justify-center">
        <Icon className={cn("size-3 transition-all duration-500 group-hover:rotate-12 group-hover:scale-110", item.color)} />
        {tier !== "free" && (
          <div className={cn("absolute -top-0.5 -right-0.5 size-1.5 rounded-full animate-pulse shadow-[0_0_4px_currentColor]", item.dot, item.color)} />
        )}
      </div>
      <span className={cn("mt-0.5 leading-none", item.color)}>{display}</span>
    </div>
  );
};

const BrandLogo = ({ className }: { className?: string }) => (
  <div className={cn("flex items-center gap-3 group select-none", className)}>
    <div className="relative shrink-0">
      {/* Solid Minimalist Logo */}
      <div className="size-9 rounded-xl bg-emerald-500 flex items-center justify-center shadow-sm transition-transform duration-300 group-hover:scale-105">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="size-5.5 text-white"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M16 8C16 8 16 5 12 5C8 5 8 8 8 8C8 11 16 13 16 16C16 16 16 19 12 19C8 19 8 16 8 16"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>

    <span className="font-display font-bold text-[17px] tracking-tight text-slate-900 dark:text-slate-100">
      SuriLedger
    </span>
  </div>
);

export function AppShell({ children }: { children: ReactNode }) {
  const t = useT();
  const { settings } = useLedger();
  const tier = settings.tier;
  const profileType = settings.profileType;
  const locale = settings.locale;
  const setLocale = useLedger((s) => s.updateSettings);
  const loc = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isDesktop, setIsDesktop] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [isAddingRecurring, setIsAddingRecurring] = useState(false); // For the old form

  useEffect(() => {
    const mql = window.matchMedia("(min-width: 768px)");
    const apply = () => setIsDesktop(mql.matches);
    apply();
    mql.addEventListener("change", apply);
    return () => mql.removeEventListener("change", apply);
  }, []);

  const getTierDisplay = () => {
    switch (tier) {
      case "free":
        return `Life Wallet`;
      case "plus":
        return `Life Wallet Plus`;
      case "growth":
        return `Growth Hub`;
      case "corporate":
        return `Corporate`;
      default:
        return "Life Wallet";
    }
  };
  const tierDisplay = getTierDisplay();

  const nav = [
    { to: "/", label: t("nav.dashboard"), icon: LayoutDashboard },
    { to: "/transactions", label: t("nav.transactions"), icon: Wallet },
    { to: "/receipts", label: t("nav.receipts"), icon: Receipt },
    { to: "/reports", label: t("nav.reports"), icon: BarChart3 },
    ...(settings.isBusinessMode ? [{ to: "/producten", label: "Producten", icon: Package }] : []),
    ...(settings.isBusinessMode ? [{ to: "/klanten", label: "Klanten", icon: Users }] : []),
  ];

  const isActive = (to: string) =>
    loc.pathname === to || (to !== "/" && loc.pathname.startsWith(to));

  const handleOpenRecurring = () => {
    setQuickMenuOpen(false);
    setTimeout(() => setRecurringOpen(true), 150);
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Desktop sidebar */}
      {isDesktop && (
        <aside
          className={`hidden md:flex flex-col border-r border-white/5 bg-slate-950/80 backdrop-blur-2xl transition-all duration-500 ease-in-out relative z-50 ${sidebarOpen ? "w-64" : "w-20"}`}
        >
          {/* Top Logo Section */}
          <div className="flex items-center p-4 h-20 border-b border-white/5">
            {sidebarOpen ? (
              <div className="flex flex-col justify-center gap-1 px-1 overflow-hidden">
                <BrandLogo className="dark:text-white" />
                <div className="pl-12 opacity-80 scale-90 origin-left">
                  <TierBadge tier={tier} display={tierDisplay} />
                </div>
              </div>
            ) : (
              <div className="w-full flex justify-center">
                <div className="size-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.3)] transition-transform hover:scale-105">
                  <span className="font-display font-black text-white text-sm">S</span>
                </div>
              </div>
            )}
          </div>

          {/* Desktop Quick Add button — Vantage Style */}
          <div className="p-4">
            <button
              onClick={() => setQuickMenuOpen(true)}
              className={cn(
                "relative w-full flex items-center gap-3 p-3 rounded-2xl text-sm font-bold transition-all duration-300 bg-emerald-500 text-white shadow-[0_4px_20px_rgba(16,185,129,0.2)] hover:shadow-[0_4px_25px_rgba(16,185,129,0.4)] hover:scale-[1.02] active:scale-[0.98] cursor-pointer group overflow-hidden",
                !sidebarOpen ? "justify-center p-3" : ""
              )}
              title={!sidebarOpen ? "Nieuwe boeking" : undefined}
            >
              <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
              <Plus size={20} strokeWidth={2.5} className="shrink-0" />
              {sidebarOpen && <span className="truncate">Nieuwe boeking</span>}
            </button>
          </div>

          <nav className="flex-1 px-3 space-y-1.5 mt-2">
            {nav.map((n) => {
              const active = isActive(n.to);
              const Icon = n.icon;
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={cn(
                    "relative flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium transition-all duration-300 group",
                    active 
                      ? "text-emerald-400 bg-white/5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)]" 
                      : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]"
                  )}
                  title={!sidebarOpen ? n.label : undefined}
                >
                  {/* Active Indicator Bar */}
                  {active && (
                    <motion.div 
                      layoutId="active-nav-indicator"
                      className="absolute left-0 w-1 h-6 bg-emerald-500 rounded-full shadow-[0_0_10px_rgba(16,185,129,0.6)]" 
                    />
                  )}
                  <Icon 
                    size={18} 
                    strokeWidth={active ? 2 : 1.5} 
                    className={cn("shrink-0 transition-colors", active ? "text-emerald-400" : "group-hover:text-slate-200")} 
                  />
                  {sidebarOpen && <span className="truncate">{n.label}</span>}
                </Link>
              );
            })}
          </nav>

          {/* Bottom Footer Section */}
          <div className="p-3 border-t border-white/5 space-y-1.5">
            <button
              onClick={() => setLocale({ locale: locale === "nl" ? "en" : "nl" })}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-slate-400 hover:text-slate-200 hover:bg-white/[0.03] transition-all cursor-pointer group"
              aria-label="Toggle language"
            >
              <span className="size-5 shrink-0 font-mono text-[9px] font-bold uppercase grid place-items-center border border-white/10 rounded group-hover:border-white/20">
                {locale}
              </span>
              {sidebarOpen && <span className="font-medium">{locale === "nl" ? "Nederlands" : "English"}</span>}
            </button>
            <Link
              to="/settings"
              className={cn(
                "relative flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium transition-all duration-300 group",
                isActive("/settings") 
                  ? "text-emerald-400 bg-white/5" 
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]"
              )}
            >
              {isActive("/settings") && (
                <motion.div 
                  layoutId="active-nav-indicator"
                  className="absolute left-0 w-1 h-6 bg-emerald-500 rounded-full shadow-[0_0_10px_rgba(16,185,129,0.6)]" 
                />
              )}
              <SettingsIcon size={18} strokeWidth={isActive("/settings") ? 2 : 1.5} className="shrink-0" />
              {sidebarOpen && <span className="font-medium">{t("nav.settings")}</span>}
            </Link>
          </div>
        </aside>
      )}

      {/* Main column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 px-4 md:px-6 h-16 bg-background/80 backdrop-blur border-b border-border md:border-b-0">
          {/* Left: mobile logo / desktop sidebar toggle */}
          {isDesktop ? (
            <button
              onClick={() => setSidebarOpen((v) => !v)}
              className="size-9 rounded-full border border-border bg-card grid place-items-center hover:bg-accent transition cursor-pointer"
              aria-label="Toggle sidebar"
            >
              <PanelLeft className="size-4" />
            </button>
          ) : (
            <Link to="/" className="flex flex-col justify-center gap-0.5 py-1 px-1 overflow-hidden">
              <BrandLogo />
              <div className="pl-12">
                <TierBadge tier={tier} display={tierDisplay} />
              </div>
            </Link>
          )}

          {/* Right: rate chip + settings */}
          <div className="flex items-center gap-2">
            <RateWidgetCompact />
            {!isDesktop && (
              <Link
                to="/settings"
                className="size-9 rounded-full border border-border bg-card grid place-items-center hover:bg-accent transition"
                aria-label="Settings"
              >
                <SettingsIcon className="size-4" />
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden">
          <AnimatePresence mode="wait">
            <motion.div
              key={loc.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto max-w-md md:max-w-5xl px-4 md:px-6 pt-4 pb-28 md:pb-10"
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile bottom nav */}
      {!isDesktop && (
        <nav className="fixed bottom-8 left-1/2 -translate-x-1/2 z-40 md:hidden w-max max-w-[95vw]">
          <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-slate-900/80 backdrop-blur-xl px-2.5 py-2.5 shadow-[0_8px_32px_rgba(0,0,0,0.4)] overflow-hidden ring-1 ring-white/5">
            {nav.slice(0, 2).map((n) => {
              const active = isActive(n.to);
              const Icon = n.icon;
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={`flex items-center justify-center size-12 rounded-full transition-all duration-300 ${
                    active 
                      ? "text-emerald-400 bg-white/5" 
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Icon size={22} strokeWidth={1.5} />
                </Link>
              );
            })}
            
            {/* Central FAB — Vantage Style */}
            <button
              onClick={() => setQuickMenuOpen(true)}
              className="relative mx-1.5 size-14 rounded-full bg-emerald-500 text-white grid place-items-center shadow-[0_0_20px_rgba(16,185,129,0.4)] active:scale-90 transition-all duration-300 cursor-pointer shrink-0 group"
              aria-label="Snel toevoegen"
            >
              <div className="absolute inset-0 rounded-full bg-emerald-400 animate-pulse opacity-20 group-hover:opacity-40" />
              <Plus size={28} strokeWidth={2} className="relative z-10" />
            </button>

            {nav.slice(2).map((n) => {
              const active = isActive(n.to);
              const Icon = n.icon;
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={`flex items-center justify-center size-12 rounded-full transition-all duration-300 ${
                    active 
                      ? "text-emerald-400 bg-white/5" 
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Icon size={22} strokeWidth={1.5} />
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      {/* Quick action choice menu (mobile + desktop) */}
      <QuickActionMenu
        open={quickMenuOpen}
        onOpenChange={setQuickMenuOpen}
        onAddRecurring={handleOpenRecurring}
      />

      {/* Recurring Hub or Form drawer */}
      {settings.isBusinessMode ? (
        <Drawer open={recurringOpen} onOpenChange={setRecurringOpen}>
          <DrawerContent className="h-[95vh] md:h-[85vh]">
            <RecurringHub
              onOpenAdd={() => {
                setRecurringOpen(false);
                setTimeout(() => setIsAddingRecurring(true), 300);
              }}
            />
          </DrawerContent>
        </Drawer>
      ) : (
        <QuickAddRecurring open={recurringOpen} onOpenChange={setRecurringOpen} />
      )}

      {/* Actual adding form (for business) */}
      <QuickAddRecurring open={isAddingRecurring} onOpenChange={setIsAddingRecurring} />
    </div>
  );
}
