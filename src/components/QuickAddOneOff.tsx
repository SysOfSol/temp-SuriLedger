import React, { useState, useMemo } from "react";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { CATEGORIES, useLedger } from "@/lib/store";
import { getCategoriesForSector, ALL_BUSINESS_CATEGORIES } from "@/lib/engine/categories";
import { BusinessPOS } from "./dashboard/business/BusinessPOS";
import type { CategoryKey, Currency, TxType, VatRate } from "@/lib/types";
import {
  Repeat,
  PlusCircle,
  User,
  Zap,
  Droplet,
  Wifi,
  Code,
  Truck,
  MoreHorizontal,
} from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

export function QuickAddOneOff({ open, onOpenChange }: Props) {
  const { settings } = useLedger();
  return settings.isBusinessMode ? (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="h-[95vh] md:h-[85vh]">
        <BusinessPOS onComplete={() => onOpenChange(false)} />
      </DrawerContent>
    </Drawer>
  ) : (
    <PersonalAddDrawer open={open} onOpenChange={onOpenChange} />
  );
}

function PersonalAddDrawer({ open, onOpenChange }: Props) {
  const { addTransaction } = useLedger();
  const [type, setType] = useState<TxType>("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<CategoryKey>("other");
  const [note, setNote] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return;
    await addTransaction({
      date: new Date().toISOString(),
      type,
      amount: amt,
      currency: "SRD",
      category,
      note,
      paymentMethod: "cash",
      isBusiness: false,
    });
    onOpenChange(false);
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Persoonlijke boeking</DrawerTitle>
        </DrawerHeader>
        <form onSubmit={submit} className="p-4 space-y-4">
          <input
            type="number"
            placeholder="Bedrag"
            className="w-full bg-secondary p-3 rounded-xl"
            onChange={(e) => setAmount(e.target.value)}
          />
          <button
            type="submit"
            className="w-full py-4 bg-brand text-primary-foreground rounded-2xl font-bold"
          >
            Opslaan
          </button>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
