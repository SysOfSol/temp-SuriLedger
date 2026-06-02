import React, { useState, useMemo } from "react";
import { useLedger, convertAmount, getEffectiveRate } from "@/lib/store";
import { getCustomerInsights } from "@/lib/engine/crm";
import { fmtMoney } from "@/lib/i18n";
import { motion, AnimatePresence } from "framer-motion";
import type { Currency } from "@/lib/types";
import {
  Search,
  ShoppingCart,
  User,
  TrendingUp,
  Plus,
  Minus,
  Trash2,
  ChevronRight,
  Package,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CartItem {
  productId: string;
  name: string;
  quantity: number;
  /** Price in the product's native currency */
  price: number;
  /** Product's native currency */
  currency: Currency;
  /** Cost price in product's native currency */
  costPrice: number;
  /** Price converted to the active target account's currency */
  convertedPrice: number;
  /** Cost price converted to the active target account's currency */
  convertedCostPrice: number;
  emoji: string;
}

export function BusinessPOS({ onComplete }: { onComplete: () => void }) {
  const { inventory, customers, transactions, processPOS, settings, accounts } = useLedger();

  const [mode, setMode] = useState<"income" | "expense">("income");
  const [search, setSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [expandedCustomer, setExpandedCustomer] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "digital">("cash");

  // Derive the active target account's currency based on selected payment method
  const targetCurrency: Currency = useMemo(() => {
    const accountId =
      paymentMethod === "cash" ? settings.cashAccountId : settings.bankAccountId;
    const account = accounts.find((a) => a.id === accountId);
    return (account?.currency ?? "SRD") as Currency;
  }, [paymentMethod, accounts, settings.cashAccountId, settings.bankAccountId]);

  // Filter products based on search
  const filteredProducts = useMemo(() => {
    return inventory.filter(
      (p) =>
        p.name.toLowerCase().includes(search.toLowerCase()) && (mode === "income" || p.isStockable),
    );
  }, [inventory, search, mode]);

  // Customer insights
  const customerInsights = useMemo(() => {
    if (!selectedCustomerId) return null;
    return getCustomerInsights(selectedCustomerId, transactions);
  }, [selectedCustomerId, transactions]);

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);

  // Cart calculations — all in the target account's currency for correct totals
  const total = cart.reduce((sum, item) => sum + item.convertedPrice * item.quantity, 0);
  const totalCost = cart.reduce((sum, item) => sum + item.convertedCostPrice * item.quantity, 0);
  const profit = Math.round((total - totalCost) * 100) / 100;

  const addToCart = (product: any) => {
    const productCurrency: Currency = (product.currency ?? "SRD") as Currency;
    const sourcePrice = mode === "income" ? product.price : product.costPrice;
    const convertedPrice = convertAmount(sourcePrice, productCurrency, targetCurrency, settings);
    const convertedCostPrice = convertAmount(product.costPrice, productCurrency, targetCurrency, settings);

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        // Limit check: cannot exceed stock during sale
        if (mode === "income" && existing.quantity >= product.stockCount) return prev;

        return prev.map((item) =>
          item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          quantity: 1,
          price: sourcePrice,
          currency: productCurrency,
          costPrice: product.costPrice,
          convertedPrice,
          convertedCostPrice,
          emoji: "📦",
        },
      ];
    });
  };

  // Re-compute converted prices in cart whenever payment method (= target currency) changes
  const recomputeCartConversions = (method: "cash" | "digital") => {
    const newAccountId =
      method === "cash" ? settings.cashAccountId : settings.bankAccountId;
    const newAccount = accounts.find((a) => a.id === newAccountId);
    const newTargetCurrency: Currency = (newAccount?.currency ?? "SRD") as Currency;

    setCart((prev) =>
      prev.map((item) => ({
        ...item,
        convertedPrice: convertAmount(item.price, item.currency, newTargetCurrency, settings),
        convertedCostPrice: convertAmount(item.costPrice, item.currency, newTargetCurrency, settings),
      })),
    );
  };

  const updateQty = (id: string, newQty: number) => {
    const product = inventory.find((p) => p.id === id);
    const validatedQty = Math.max(1, newQty);

    setCart((prev) =>
      prev.map((item) => {
        if (item.productId === id && product) {
          // Limit check: cannot exceed stock during sale
          const finalQty =
            mode === "income" && validatedQty > product.stockCount
              ? product.stockCount
              : validatedQty;
          return { ...item, quantity: finalQty };
        }
        return item;
      }),
    );
  };

  const removeFromCart = (id: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== id));
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;

    await processPOS({
      // Pass the native (source) price — processPOS handles conversion to account currency
      items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity, price: i.price })),
      customerId: selectedCustomerId || undefined,
      type: mode,
      paymentMethod,
      vatRate: settings.vatRegistered ? 10 : undefined,
    });

    onComplete();
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden pb-safe">
      {/* ── Mode Switcher ── */}
      <div className="flex p-1 bg-muted rounded-xl mx-4 mt-2">
        <button
          onClick={() => {
            setMode("income");
            setCart([]);
          }}
          className={cn(
            "flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition",
            mode === "income"
              ? "bg-background text-emerald-600 shadow-sm"
              : "text-muted-foreground",
          )}
        >
          <ArrowUpRight className="size-3.5" /> Verkoop (Sale)
        </button>
        <button
          onClick={() => {
            setMode("expense");
            setCart([]);
          }}
          className={cn(
            "flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-bold transition",
            mode === "expense"
              ? "bg-background text-orange-600 shadow-sm"
              : "text-muted-foreground",
          )}
        >
          <ArrowDownLeft className="size-3.5" /> Inkoop (Restock)
        </button>
      </div>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden p-4 gap-4">
        {/* ── Catalog Section ── */}
        <div className="flex-1 flex flex-col min-h-0 min-w-0">
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Zoek product of dienst..."
              className="w-full bg-secondary pl-10 pr-4 py-3 rounded-2xl outline-none focus:ring-2 focus:ring-brand/20 transition"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex-1 overflow-y-auto grid grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-1.5 pr-1 scrollbar-thin">
            {filteredProducts.map((product) => (
              <button
                key={product.id}
                onClick={() => addToCart(product)}
                className="aspect-square flex flex-col items-center justify-center p-1 rounded-lg border border-border bg-card hover:border-brand/50 hover:shadow-sm transition group text-center relative overflow-hidden"
              >
                <div className="size-5 md:size-8 rounded-md bg-secondary grid place-items-center mb-0.5 group-hover:bg-brand/10 transition">
                  <Package className="size-2.5 md:size-4 text-muted-foreground group-hover:text-brand" />
                </div>
                <div className="font-bold text-[9px] md:text-xs leading-none mb-0.5 truncate w-full px-0.5">
                  {product.name}
                </div>
                <div className="text-[8px] md:text-[10px] font-num text-muted-foreground">
                  {fmtMoney(mode === "income" ? product.price : product.costPrice, product.currency || "SRD")}
                </div>
                {product.currency && product.currency !== targetCurrency && (
                  <div className="text-[7px] md:text-[9px] font-num text-brand/70 leading-none">
                    ≈ {fmtMoney(convertAmount(mode === "income" ? product.price : product.costPrice, product.currency, targetCurrency, settings), targetCurrency)}
                  </div>
                )}
                {product.isStockable && (
                  <div
                    className={cn(
                      "mt-0.5 px-1 py-0 rounded-full text-[8px] font-bold uppercase tracking-wider",
                      product.stockCount > product.minStockThreshold
                        ? "bg-emerald-50 text-emerald-600"
                        : "bg-red-50 text-red-600",
                    )}
                  >
                    {product.stockCount}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ── Cart & Customer Section ── */}
        <div className="w-full md:w-80 flex flex-col bg-card border border-border rounded-3xl overflow-hidden shadow-sm">
          {/* Customer Selection */}
          <div className="p-4 border-b border-border space-y-3">
            {mode === "income" && (
              <div className="space-y-3">
                <select
                  className="w-full bg-secondary p-3 rounded-xl text-sm"
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                >
                  <option value="">Selecteer klant (optioneel)</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                {selectedCustomer && customerInsights && (
                  <div className="border border-brand/20 rounded-2xl overflow-hidden">
                    <button
                      onClick={() => setExpandedCustomer(!expandedCustomer)}
                      className="w-full flex items-center justify-between p-3 text-[10px] text-brand font-bold uppercase tracking-widest hover:bg-brand/5 transition"
                    >
                      <span className="flex items-center gap-2"><User className="size-3" /> Klant Inzicht</span>
                      <motion.div
                        animate={{ rotate: expandedCustomer ? 90 : 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        <ChevronRight className="size-3" />
                      </motion.div>
                    </button>
                    <AnimatePresence>
                      {expandedCustomer && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                        >
                          <div className="px-3 pb-3 pt-1 space-y-2 border-t border-brand/10">
                            {customerInsights.lastPaymentDate && (
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Clock className="size-3" /> Laatst:{" "}
                                {new Date(customerInsights.lastPaymentDate).toLocaleDateString("nl-SR")}
                              </div>
                            )}
                            {customerInsights.topProductIds.length > 0 && (
                              <div className="space-y-1">
                                <div className="flex items-center gap-2 text-[10px] text-muted-foreground uppercase font-medium">
                                  <Star className="size-3" /> Vaakst gekocht:
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {customerInsights.topProductIds.map((pid) => {
                                    const p = inventory.find((x) => x.id === pid);
                                    if (!p) return null;
                                    return (
                                      <button
                                        key={pid}
                                        onClick={() => addToCart(p)}
                                        className="text-[10px] bg-background border border-border px-2 py-1 rounded-lg hover:border-brand transition"
                                      >
                                        {p.name}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Cart Items - Scrollable */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center opacity-30">
                <ShoppingCart className="size-10 mb-2" />
                <p className="text-xs">Mandje is leeg</p>
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item.productId}
                  className="flex flex-col gap-2 p-3 bg-secondary/50 rounded-2xl border border-border/50 group"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-bold truncate pr-2">{item.name}</div>
                    <button
                      onClick={() => removeFromCart(item.productId)}
                      className="text-muted-foreground hover:text-red-500 transition"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={item.quantity}
                        onChange={(e) => updateQty(item.productId, parseInt(e.target.value) || 1)}
                        className="w-16 text-center text-base font-num font-bold bg-background border border-border rounded-lg py-2 outline-none focus:ring-2 focus:ring-brand/20 transition-all"
                      />
                    </div>
                    <div className="font-num text-sm font-bold">
                      {fmtMoney(item.convertedPrice * item.quantity, targetCurrency)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Checkout Footer */}
          <div className="p-4 bg-muted/30 border-t border-border space-y-3">
            {mode === "income" && cart.length > 0 && (
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 font-bold uppercase tracking-widest">
                  <TrendingUp className="size-3" /> Bruto Winst
                </div>
                <div className="font-num text-sm font-bold text-emerald-600">
                  +{fmtMoney(profit, targetCurrency)}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between px-1">
              <div className="text-xs text-muted-foreground font-medium">Totaal</div>
              <div className="text-xl font-num font-bold">{fmtMoney(total, targetCurrency)}</div>
            </div>

            <div className="flex gap-2 p-1 bg-muted rounded-xl">
              <button
                onClick={() => {
                  setPaymentMethod("cash");
                  recomputeCartConversions("cash");
                }}
                className={cn(
                  "flex-1 py-2 rounded-lg text-[10px] font-bold uppercase transition",
                  paymentMethod === "cash" ? "bg-background shadow-sm" : "text-muted-foreground",
                )}
              >
                Cash
              </button>
              <button
                onClick={() => {
                  setPaymentMethod("digital");
                  recomputeCartConversions("digital");
                }}
                className={cn(
                  "flex-1 py-2 rounded-lg text-[10px] font-bold uppercase transition",
                  paymentMethod === "digital" ? "bg-background shadow-sm" : "text-muted-foreground",
                )}
              >
                Bank/Tikkie
              </button>
            </div>

            <button
              disabled={cart.length === 0}
              onClick={handleCheckout}
              className="w-full py-4 bg-brand text-primary-foreground rounded-2xl font-bold shadow-lg shadow-brand/20 hover:brightness-110 active:scale-[0.98] transition disabled:opacity-50 disabled:shadow-none"
            >
              {mode === "income" ? "Verkoop Bevestigen" : "Voorraad Toevoegen"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
