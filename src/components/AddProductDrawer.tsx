import React, { useState, useEffect } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { useLedger } from "@/lib/store";
import type { InventoryItem } from "@/lib/types";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  itemToEdit?: InventoryItem | null;
}

export function AddProductDrawer({ open, onOpenChange, itemToEdit }: Props) {
  const { addInventoryItem, updateInventoryItem } = useLedger();
  const [name, setName] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [currency, setCurrency] = useState<"SRD" | "USD" | "EUR">("SRD");
  const [type, setType] = useState<"product" | "service">("product");
  const [isStockable, setIsStockable] = useState(true);
  const [initialStock, setInitialStock] = useState("");
  const [minStockThreshold, setMinStockThreshold] = useState("");

  useEffect(() => {
    if (itemToEdit) {
      setName(itemToEdit.name);
      setSellingPrice(itemToEdit.price.toString());
      setCostPrice(itemToEdit.costPrice.toString());
      setCurrency(itemToEdit.currency);
      setType(itemToEdit.type);
      setIsStockable(itemToEdit.isStockable);
      setInitialStock(itemToEdit.stockCount.toString());
      setMinStockThreshold(itemToEdit.minStockThreshold.toString());
    } else {
      setName("");
      setSellingPrice("");
      setCostPrice("");
      setCurrency("SRD");
      setType("product");
      setIsStockable(true);
      setInitialStock("");
      setMinStockThreshold("");
    }
  }, [itemToEdit, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const itemData = {
      name,
      price: parseFloat(sellingPrice || "0"),
      costPrice: parseFloat(costPrice || "0"),
      currency,
      type,
      isStockable: type === "product" ? isStockable : false,
      stockCount: type === "product" && isStockable ? parseInt(initialStock) || 0 : 0,
      minStockThreshold: type === "product" && isStockable ? parseInt(minStockThreshold) || 0 : 0,
    };

    if (itemToEdit) {
      await updateInventoryItem(itemToEdit.id, itemData);
    } else {
      await addInventoryItem({
        ...itemData,
        soldCount: 0,
      });
    }
    onOpenChange(false);
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{itemToEdit ? "Item bewerken" : "Nieuw item toevoegen"}</DrawerTitle>
        </DrawerHeader>
        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <div className="space-y-2">
            <label className="text-sm font-medium text-muted-foreground">Naam</label>
            <input
              className="w-full bg-secondary rounded-2xl px-4 py-3"
              placeholder="Product of dienst naam"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Verkoopprijs</label>
              <input
                className="w-full bg-secondary rounded-2xl px-4 py-3"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Kostenprijs</label>
              <input
                className="w-full bg-secondary rounded-2xl px-4 py-3"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Valuta</label>
              <select
                className="w-full bg-secondary rounded-2xl px-4 py-3"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as any)}
              >
                <option value="SRD">SRD</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-muted-foreground">Type</label>
              <select
                className="w-full bg-secondary rounded-2xl px-4 py-3"
                value={type}
                onChange={(e) => setType(e.target.value as any)}
              >
                <option value="product">Product</option>
                <option value="service">Dienst</option>
              </select>
            </div>
          </div>

          {type === "product" && (
            <>
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">
                  Voorraad bijhouden
                </label>
                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    checked={isStockable}
                    onChange={(e) => setIsStockable(e.target.checked)}
                  />
                </div>
              </div>

              {isStockable && (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">
                      Beginvoorraad
                    </label>
                    <input
                      className="w-full bg-secondary rounded-2xl px-4 py-3"
                      type="number"
                      min="0"
                      placeholder="0"
                      value={initialStock}
                      onChange={(e) => setInitialStock(e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground">
                      Minimum voorraad
                    </label>
                    <input
                      className="w-full bg-secondary rounded-2xl px-4 py-3"
                      type="number"
                      min="0"
                      placeholder="0"
                      value={minStockThreshold}
                      onChange={(e) => setMinStockThreshold(e.target.value)}
                    />
                  </div>
                </>
              )}
            </>
          )}

          <Button type="submit" className="w-full">
            {itemToEdit ? "Wijzigingen opslaan" : (type === "product" && isStockable ? "Product opslaan" : "Dienst opslaan")}
          </Button>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
