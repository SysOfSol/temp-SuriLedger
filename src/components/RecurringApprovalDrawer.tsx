import React from "react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
  DrawerFooter,
  DrawerClose,
} from "@/components/ui/drawer";
import { RecurringItem, useRecurring } from "@/lib/recurring";
import { useLedger } from "@/lib/store";
import { Button } from "@/components/ui/button";

interface Props {
  item: RecurringItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RecurringApprovalDrawer({ item, open, onOpenChange }: Props) {
  const { addTransaction } = useLedger();
  const { setPaid, update } = useRecurring();
  const ym = new Date().toISOString().slice(0, 7);

  const handleProcess = (shouldAutomate: boolean) => {
    // 1. Maak transactie aan
    addTransaction({
      date: new Date().toISOString(),
      type: item.type,
      amount: item.amount,
      currency: item.currency,
      accountId: item.accountId,
      category: item.category,
      note: `Automatische verwerking: ${item.name}`,
      paymentMethod: item.paymentMethod || "digital",
      isBusiness: false,
    });

    // 2. Maak frequency-aware marker
    const now = new Date();
    const marker = item.frequency === 'yearly' ? now.getFullYear().toString() : 
                   item.frequency === 'weekly' ? `${now.getFullYear()}-${Math.floor(now.getDate() / 7)}` : 
                   now.toISOString().slice(0, 7);

    // 3. Markeer als betaald/ontvangen
    setPaid(item.id, marker);

    // 4. Indien gevraagd, zet autoPay aan
    if (shouldAutomate) {
      update(item.id, { autoPay: true });
    }

    onOpenChange(false);
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Vaste post: {item.name}</DrawerTitle>
          <DrawerDescription>
            Is de {item.type === "income" ? "inkomst van" : "uitgave voor"} <b>{item.name}</b> van{" "}
            <b>
              {item.amount} {item.currency}
            </b>{" "}
            al verwerkt?
          </DrawerDescription>
        </DrawerHeader>
        <DrawerFooter className="flex flex-col gap-2">
          <Button onClick={() => handleProcess(false)}>Ja, verwerk nu</Button>
          <Button variant="outline" onClick={() => handleProcess(true)}>
            Ja, verwerk en automatiseer vanaf nu
          </Button>
          <DrawerClose asChild>
            <Button variant="ghost">Niet nu</Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
