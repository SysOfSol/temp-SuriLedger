import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useLedger } from "@/lib/store";
import { useState, useMemo } from "react";
import { Package, Plus, Trash2, AlertTriangle, Edit, Utensils } from "lucide-react";
import { fmtMoney, toSRD } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { toast } from "sonner";
import { AddProductDrawer } from "@/components/AddProductDrawer";
import type { InventoryItem } from "@/lib/types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/producten")({ component: ProductPage });

function ProductPage() {
  const { inventory, settings, removeInventoryItem } = useLedger();
  const [open, setOpen] = useState(false);
  const [itemToEdit, setItemToEdit] = useState<InventoryItem | null>(null);
  const [filterType, setFilterType] = useState<"all" | "product" | "service">("all");
  const [filterStockStatus, setFilterStockStatus] = useState<
    "all" | "in-stock" | "low-stock" | "out-of-stock"
  >("all");
  const [sortBy, setSortBy] = useState<"name" | "stockValue" | "soldCount" | "type">("name");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  // Filter inventory based on selections
  const filteredInventory = useMemo(() => {
    return inventory.filter((item) => {
      // Type filter
      if (filterType !== "all" && item.type !== filterType) return false;

      // Stock status filter
      if (filterStockStatus !== "all" && item.isStockable) {
        if (filterStockStatus === "in-stock" && item.stockCount <= item.minStockThreshold)
          return false;
        if (
          filterStockStatus === "low-stock" &&
          (item.stockCount > item.minStockThreshold || item.stockCount === 0)
        )
          return false;
        if (filterStockStatus === "out-of-stock" && item.stockCount > 0) return false;
      }

      return true;
    });
  }, [inventory, filterType, filterStockStatus]);

  // Sort inventory
  const sortedInventory = useMemo(() => {
    return [...filteredInventory].sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case "name":
          comparison = a.name.localeCompare(b.name);
          break;
        case "stockValue":
          comparison = a.stockCount * a.costPrice - b.stockCount * b.costPrice;
          break;
        case "soldCount":
          comparison = a.soldCount - b.soldCount;
          break;
        case "type":
          comparison = a.type.localeCompare(b.type);
          break;
      }
      return sortDirection === "asc" ? comparison : -comparison;
    });
  }, [filteredInventory, sortBy, sortDirection]);

  // Calculate total inventory value in SRD
  const totalInventoryValueSRD = useMemo(() => {
    return inventory.reduce((total, item) => {
      if (item.isStockable) {
        const itemValueSRD = toSRD(item.stockCount * item.costPrice, item.currency, settings);
        return total + itemValueSRD;
      }
      return total;
    }, 0);
  }, [inventory, settings]);

  const handleEdit = (item: InventoryItem) => {
    setItemToEdit(item);
    setOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm("Weet je zeker dat je dit item wilt verwijderen?")) {
      await removeInventoryItem(id);
      toast.success("Item verwijderd");
    }
  };

  return (
    <AppShell>
      <div className="mb-8 space-y-6">
        {/* Header Title & Actions */}
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl font-bold text-foreground">Producten</h1>
          <Button onClick={() => setOpen(true)} className="rounded-full gap-2 px-5 shadow-sm">
            <Plus className="size-4" /> Item toevoegen
          </Button>
        </div>

        {/* Stats Card (Prominent) */}
        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-1 rounded-3xl bg-slate-900 dark:bg-slate-800 p-6 shadow-xl shadow-slate-200 dark:shadow-none flex flex-col justify-center">
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Voorraadwaarde</span>
            <div className="font-num text-2xl font-bold text-white mt-1">
              {fmtMoney(totalInventoryValueSRD, "SRD")}
            </div>
            <span className="text-[9px] text-slate-500 mt-0.5">Totale waarde op kostprijs</span>
          </div>

          {/* Minimalist Filters */}
          <div className="md:col-span-2 flex items-center gap-3">
             <div className="flex flex-wrap gap-2">
                {/* Type Filter */}
                <Select value={filterType} onValueChange={(v) => setFilterType(v as any)}>
                  <SelectTrigger className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-4 py-2 rounded-full text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 transition cursor-pointer border-none shadow-none h-auto w-auto">
                    <Package className="size-3.5 text-slate-500" />
                    <SelectValue placeholder="Type: Alle" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Type: Alle</SelectItem>
                    <SelectItem value="product">Producten</SelectItem>
                    <SelectItem value="service">Diensten</SelectItem>
                  </SelectContent>
                </Select>

                {/* Stock Filter */}
                <Select value={filterStockStatus} onValueChange={(v) => setFilterStockStatus(v as any)}>
                  <SelectTrigger className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-4 py-2 rounded-full text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 transition cursor-pointer border-none shadow-none h-auto w-auto">
                    <AlertTriangle className="size-3.5 text-slate-500" />
                    <SelectValue placeholder="Voorraad: Alle" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Voorraad: Alle</SelectItem>
                    <SelectItem value="in-stock">Op voorraad</SelectItem>
                    <SelectItem value="low-stock">Laag</SelectItem>
                    <SelectItem value="out-of-stock">Uitverkocht</SelectItem>
                  </SelectContent>
                </Select>
             </div>
          </div>
        </div>
      </div>

      <AddProductDrawer 
        open={open} 
        onOpenChange={(v) => {
          setOpen(v);
          if (!v) setItemToEdit(null);
        }} 
        itemToEdit={itemToEdit}
      />

      <div className="overflow-x-auto rounded-3xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Naam</TableHead>
              <TableHead className="text-center">Type</TableHead>
              <TableHead className="text-right">Kostenprijs</TableHead>
              <TableHead className="text-right">Verkoopprijs</TableHead>
              <TableHead className="text-center">Valuta</TableHead>
              <TableHead className="text-right">Voorraad</TableHead>
              <TableHead className="text-right">Verkocht</TableHead>
              <TableHead className="text-right">Waarde (SRD)</TableHead>
              <TableHead className="text-center">Acties</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedInventory.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                  Geen items gevonden met de huidige filters.
                </TableCell>
              </TableRow>
            ) : (
              sortedInventory.map((item) => (
                <TableRow key={item.id} className="hover:bg-muted/30">
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell className="text-center flex items-center justify-center gap-2">
                    {item.type === "product" ? (
                      <Package className="size-4" />
                    ) : (
                      <Utensils className="size-4 text-muted-foreground" />
                    )}
                    <span className="text-xs text-muted-foreground capitalize">
                      {item.type}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    {fmtMoney(item.costPrice || 0, item.currency)}
                  </TableCell>
                  <TableCell className="text-right">
                    {fmtMoney(item.price || 0, item.currency)}
                  </TableCell>
                  <TableCell className="text-center text-sm">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs ${item.currency === "SRD" ? "bg-green-100 text-green-700" : item.currency === "USD" ? "bg-blue-100 text-blue-700" : "bg-yellow-100 text-yellow-700"}`}
                    >
                      {item.currency}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    {item.isStockable ? item.stockCount || 0 : "-"}
                  </TableCell>
                  <TableCell className="text-right">{item.soldCount || 0}</TableCell>
                  <TableCell className="text-right font-medium">
                    {item.isStockable
                      ? fmtMoney(
                          toSRD(
                            (item.stockCount || 0) * (item.costPrice || 0),
                            item.currency,
                            settings,
                          ),
                          "SRD",
                        )
                      : "-"}
                  </TableCell>
                  <TableCell className="text-center space-x-2">
                    <button
                      onClick={() => handleEdit(item)}
                      className="p-2 rounded-xl text-amber-500/80 hover:text-amber-600 hover:bg-amber-50 hover:scale-105 hover:rotate-3 transition-all duration-200 active:scale-98"
                      title="Bewerken"
                    >
                      <Edit className="size-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="p-2 rounded-xl text-red-500/80 hover:text-red-600 hover:bg-red-50 hover:scale-105 hover:-rotate-3 transition-all duration-200 active:scale-98"
                      title="Verwijderen"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
          <TableFooter className="bg-transparent border-t border-border">
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={9} className="text-left text-sm text-muted-foreground py-3">
                {sortedInventory.length} van de {inventory.length} items weergegeven
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    </AppShell>
  );
}