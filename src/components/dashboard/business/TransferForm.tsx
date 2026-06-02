import React, { useState, useEffect } from "react";
import { useLedger } from "@/lib/store";
import { ArrowRightLeft } from "lucide-react";

export function TransferForm({ onComplete }: { onComplete: () => void }) {
  const { accounts, addTransaction } = useLedger();
  const [fromId, setFromId] = useState(accounts[0]?.id || "");
  const [toId, setToId] = useState(accounts[1]?.id || "");
  const [amount, setAmount] = useState("");

  // Intelligent toggle: if 'from' is bank, 'to' becomes cash, and vice-versa
  useEffect(() => {
    if (!fromId || accounts.length < 2) return;
    const fromAcc = accounts.find((a) => a.id === fromId);
    if (!fromAcc) return;

    const targetKind = fromAcc.kind === "bank" ? "cash" : "bank";
    const targetAcc = accounts.find((a) => a.kind === targetKind);
    
    if (targetAcc && targetAcc.id !== fromId) {
      setToId(targetAcc.id);
    }
  }, [fromId, accounts]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amount);
    
    // Debugging
    console.log("Submit attempt:", { amt, fromId, toId });

    // Prevent negative amounts and invalid selections
    if (!amt || amt <= 0 || !fromId || !toId || fromId === toId) {
        console.warn("Validation failed:", { amt, fromId, toId });
        return;
    }

    await addTransaction({
      date: new Date().toISOString(),
      type: "transfer",
      amount: amt,
      currency: "SRD",
      accountId: fromId,
      toAccountId: toId,
      category: "other",
      note: "Interne overboeking",
      paymentMethod: "digital",
      isBusiness: true,
    });
    onComplete();
  };

  return (
    <form
      onSubmit={submit}
      className="space-y-2.5 relative"
      onClick={(e) => e.stopPropagation()}
    >
      <div>
        <label className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider block mb-0.5">
          Van rekening
        </label>
        <select
          className="w-full bg-background text-foreground border border-white/10 py-2 px-3 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-brand"
          value={fromId}
          onChange={(e) => setFromId(e.target.value)}
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider block mb-0.5">
          Naar rekening
        </label>
        <select
          className="w-full bg-background text-foreground border border-white/10 py-2 px-3 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-brand"
          value={toId}
          onChange={(e) => setToId(e.target.value)}
        >
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>
      <input
        type="number"
        min="0"
        placeholder="Bedrag in SRD"
        className="w-full bg-background text-foreground border border-white/10 py-2 px-3 rounded-lg text-xs font-medium outline-none focus:ring-2 focus:ring-brand mt-2"
        value={amount}
        onChange={(e) => {
            const val = parseFloat(e.target.value);
            if (e.target.value === '' || val >= 0) setAmount(e.target.value);
        }}
      />
      <button
        type="submit"
        className="w-full py-2 bg-brand text-primary-foreground rounded-xl font-bold text-xs shadow-lg hover:bg-brand/90 transition mt-1"
      >
        Overboeken
      </button>
    </form>
  );
}
