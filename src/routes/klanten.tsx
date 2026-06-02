import { useState, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useLedger } from "@/lib/store";
import { Users, Phone, Mail, Plus, ChevronDown, ChevronUp, AlertCircle, Trash2, Edit2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { fmtMoney } from "@/lib/i18n";
import { Customer } from "@/lib/types";

export const Route = createFileRoute("/klanten")({
  component: KlantenPage,
});

function CustomerRow({ customer }: { customer: Customer }) {
  const { transactions, inventory, updateCustomer, deleteCustomer } = useLedger();
  const [isOpen, setIsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(customer.name);

  const customerTxs = transactions.filter((tx) => tx.customerId === customer.id);
  const productIds = Array.from(new Set(customerTxs.map((tx) => tx.productId).filter(Boolean)));
  const purchasedProducts = productIds
    .map((pid) => inventory.find((i) => i.id === pid)?.name)
    .filter(Boolean);

  // Bepaal of we een dropdown nodig hebben (te veel info?)
  const hasExtraInfo = purchasedProducts.length > 2 || !!customer.email;

  const initials = customer.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleDelete = () => {
    if (confirm("Weet je zeker dat je deze klant wilt verwijderen?")) {
      deleteCustomer(customer.id);
    }
  };

  const handleUpdate = () => {
    updateCustomer(customer.id, { ...customer, name });
    setIsEditing(false);
  };

  return (
    <div className={`bg-card border border-border rounded-lg overflow-hidden transition-all text-sm group hover:border-brand/30 hover:shadow-sm ${isOpen ? "ring-1 ring-brand/30" : ""}`}>
      <div
        className={`px-4 py-2.5 flex items-center justify-between ${hasExtraInfo ? "cursor-pointer hover:bg-muted/30" : ""}`}
        onClick={() => hasExtraInfo && setIsOpen(!isOpen)}
      >
        <div className="flex items-center gap-3 flex-1">
          <div className="size-7 rounded-full bg-brand/10 text-brand flex items-center justify-center font-bold text-[10px]">
            {initials}
          </div>
          <div className="font-medium flex items-center gap-2 flex-1">
            {isEditing ? (
              <input value={name} onChange={(e) => setName(e.target.value)} onClick={(e) => e.stopPropagation()} className="font-bold bg-secondary p-1 rounded w-full" />
            ) : (
              <>
                {customer.name}
                {customer.whatsApp && <span className="text-[10px] bg-secondary px-1.5 py-0.5 rounded text-brand font-mono">{customer.whatsApp}</span>}
              </>
            )}
          </div>
          
          {/* Inline info: direct zichtbaar (alleen producten) */}
          <div className="hidden md:flex items-center gap-3 text-xs text-muted-foreground flex-1">
             <span className="truncate max-w-[200px]">{purchasedProducts.slice(0, 3).join(", ")}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
            <div className="font-bold text-brand text-right">{fmtMoney(customer.totalSpend || 0, "SRD")}</div>
            {hasExtraInfo && (isOpen ? <ChevronUp className="size-4 text-muted-foreground" /> : <ChevronDown className="size-4 text-muted-foreground" />)}
        </div>
      </div>

      {isOpen && hasExtraInfo && (
        <div className="px-4 py-3 border-t border-border bg-muted/20 text-xs">
          <div className="flex justify-between items-start gap-4">
            <div className="space-y-1">
                {customer.whatsApp && <div className="text-brand">WhatsApp: {customer.whatsApp}</div>}
                {customer.email && <div className="text-brand">E-mail: {customer.email}</div>}
            </div>
            <div className="flex gap-2">
                <button onClick={() => isEditing ? handleUpdate() : setIsEditing(true)} className="text-brand hover:underline">Bewerken</button>
                <button onClick={handleDelete} className="text-red-500 hover:underline">Verwijderen</button>
            </div>
          </div>
          <div className="mt-2 text-muted-foreground">Producten: {purchasedProducts.join(", ")}</div>
        </div>
      )}
    </div>
  );
}

function KlantenPage() {
  const { customers, addCustomer } = useLedger();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [countryCode, setCountryCode] = useState("+597");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);

  const isDuplicate = useMemo(() => 
    customers.some((c) => c.name.toLowerCase() === name.toLowerCase().trim()), 
  [customers, name]);

  const isValidPhone = /^\d{6,10}$/.test(phone.replace(/\D/g, ""));
  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDuplicate) { setError("Deze klantnaam bestaat al."); return; }
    if (phone && !isValidPhone) { setError("Ongeldig telefoonnummer."); return; }
    if (email && !isValidEmail) { setError("Ongeldig e-mailadres."); return; }

    await addCustomer({ name: name.trim(), whatsApp: `${countryCode}${phone.replace(/\D/g, "")}`, email });
    setName(""); setPhone(""); setEmail(""); setOpen(false); setError(null);
  };

  return (
    <AppShell>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Klanten</h1>
          <p className="text-sm text-muted-foreground mt-1">Beheer je zakelijke contacten</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <button className="flex items-center gap-2 bg-brand text-primary-foreground px-4 py-2 rounded-xl text-sm font-medium hover:brightness-110 transition">
              <Plus className="size-4" /> Nieuwe klant
            </button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nieuwe klant toevoegen</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 pt-4">
              <div className="relative">
                <input required placeholder="Naam" className={`w-full bg-secondary p-3 rounded-xl ${isDuplicate ? "border-2 border-red-500" : ""}`} value={name} onChange={(e) => {setName(e.target.value); setError(null);}} />
                {isDuplicate && <p className="text-red-500 text-xs mt-1">Deze naam is al in gebruik.</p>}
              </div>
              
              <div className="flex gap-2">
                <select className="bg-secondary p-3 rounded-xl" value={countryCode} onChange={(e) => setCountryCode(e.target.value)}>
                  <option value="+597">+597 (SR)</option>
                  <option value="+1">+1 (US/CA)</option>
                  <option value="+31">+31 (NL)</option>
                  <option value="+599">+599 (AN)</option>
                  <option value="+44">+44 (UK)</option>
                  <option value="+49">+49 (DE)</option>
                  <option value="+33">+33 (FR)</option>
                  <option value="+32">+32 (BE)</option>
                  <option value="+55">+55 (BR)</option>
                  <option value="+57">+57 (CO)</option>
                  <option value="+58">+58 (VE)</option>
                </select>
                <input placeholder="Nummer" className={`w-full bg-secondary p-3 rounded-xl ${phone && !isValidPhone ? "border-2 border-red-500" : ""}`} value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              
              <input type="email" placeholder="E-mail" className={`w-full bg-secondary p-3 rounded-xl ${email && !isValidEmail ? "border-2 border-red-500" : ""}`} value={email} onChange={(e) => setEmail(e.target.value)} />
              
              {error && <p className="text-red-500 text-sm flex items-center gap-2"><AlertCircle className="size-4" /> {error}</p>}
              
              <button disabled={!!isDuplicate || (phone !== "" && !isValidPhone) || (email !== "" && !isValidEmail)} type="submit" className="w-full py-3 bg-brand text-primary-foreground rounded-xl font-bold disabled:opacity-50">
                Opslaan
              </button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {customers.length === 0 ? (
          <div className="p-8 text-center rounded-3xl border border-dashed border-border text-muted-foreground">
            <Users className="size-10 mx-auto mb-2 opacity-50" />
            <p>Nog geen klanten toegevoegd.</p>
          </div>
        ) : (
          customers.map((c) => <CustomerRow key={c.id} customer={c} />)
        )}
      </div>
    </AppShell>
  );
}

