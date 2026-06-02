/**
 * categories.ts
 * Sector-intelligente categorie mapping voor SuriLedger Business.
 */

import {
  ShoppingCart,
  Truck,
  Package,
  TrendingUp,
  DollarSign,
  Code,
  CreditCard,
  Users,
  Globe,
  HardDrive,
  Wrench,
  Shield,
  Droplet,
  AlertCircle,
  Archive,
  Flame,
  Droplets,
  FileText,
  Zap,
  Utensils,
  Briefcase,
  Home,
  MoreHorizontal,
  type LucideIcon,
} from "lucide-react";
import type { BusinessSector, CategoryKey, VatRate, TxType } from "../types";

export interface CategoryDef {
  key: CategoryKey;
  nl: string;
  en: string;
  icon: LucideIcon;
  emoji: string;
  defaultVatRate: VatRate;
  defaultType: TxType;
  sectors: BusinessSector[];
}

const SHARED_PERSONAL: CategoryDef[] = [
  {
    key: "salary",
    nl: "Salaris",
    en: "Salary",
    icon: Briefcase,
    emoji: "💰",
    defaultVatRate: 0,
    defaultType: "income",
    sectors: [],
  },
  {
    key: "rent",
    nl: "Huur",
    en: "Rent",
    icon: Home,
    emoji: "🏠",
    defaultVatRate: 0,
    defaultType: "expense",
    sectors: [],
  },
  {
    key: "other",
    nl: "Overig",
    en: "Other",
    icon: MoreHorizontal,
    emoji: "📦",
    defaultVatRate: 10,
    defaultType: "expense",
    sectors: [],
  },
];

const RETAIL_CATEGORIES: CategoryDef[] = [
  {
    key: "customs_clearance",
    nl: "Inklaringskosten",
    en: "Customs Clearance",
    icon: Package,
    emoji: "📦",
    defaultVatRate: 10,
    defaultType: "expense",
    sectors: ["retail"],
  },
  {
    key: "packaging",
    nl: "Verpakking (Tassi)",
    en: "Packaging",
    icon: Package,
    emoji: "🛍️",
    defaultVatRate: 10,
    defaultType: "expense",
    sectors: ["retail"],
  },
  {
    key: "driver_allowance",
    nl: "Chauffeurs-daggeld",
    en: "Driver Allowance",
    icon: Truck,
    emoji: "🚚",
    defaultVatRate: 0,
    defaultType: "expense",
    sectors: ["retail"],
  },
  {
    key: "spoilage",
    nl: "Bedorven vracht",
    en: "Spoilage",
    icon: AlertCircle,
    emoji: "⚠️",
    defaultVatRate: 0,
    defaultType: "expense",
    sectors: ["retail"],
  },
  {
    key: "consignment_sales",
    nl: "Consignatie-verkoop",
    en: "Consignment Sales",
    icon: ShoppingCart,
    emoji: "🏪",
    defaultVatRate: 10,
    defaultType: "income",
    sectors: ["retail"],
  },
  {
    key: "forex_gain",
    nl: "Koerswinst Kas",
    en: "FX Gain",
    icon: TrendingUp,
    emoji: "📈",
    defaultVatRate: 0,
    defaultType: "income",
    sectors: ["retail"],
  },
];

const SERVICES_CATEGORIES: CategoryDef[] = [
  {
    key: "saas_subscriptions",
    nl: "SaaS Abonnementen",
    en: "SaaS Subscriptions",
    icon: Code,
    emoji: "💻",
    defaultVatRate: 10,
    defaultType: "expense",
    sectors: ["services"],
  },
  {
    key: "international_banking",
    nl: "Int'l Bankkosten",
    en: "Int'l Banking Fees",
    icon: CreditCard,
    emoji: "🏦",
    defaultVatRate: 0,
    defaultType: "expense",
    sectors: ["services"],
  },
  {
    key: "representation",
    nl: "Representatie",
    en: "Representation",
    icon: Users,
    emoji: "🤝",
    defaultVatRate: 10,
    defaultType: "expense",
    sectors: ["services"],
  },
  {
    key: "remittance_income",
    nl: "Buitenlandse Betaling",
    en: "Remittance Income",
    icon: Globe,
    emoji: "🌐",
    defaultVatRate: 0,
    defaultType: "income",
    sectors: ["services"],
  },
  {
    key: "retainer",
    nl: "Retainer Fee",
    en: "Retainer Fee",
    icon: Briefcase,
    emoji: "📋",
    defaultVatRate: 10,
    defaultType: "income",
    sectors: ["services"],
  },
  {
    key: "consulting",
    nl: "Consultancy",
    en: "Consulting",
    icon: DollarSign,
    emoji: "💼",
    defaultVatRate: 10,
    defaultType: "income",
    sectors: ["services"],
  },
];

const CONSTRUCTION_CATEGORIES: CategoryDef[] = [
  {
    key: "day_laborers",
    nl: "Daggelders",
    en: "Day Laborers",
    icon: Users,
    emoji: "👷",
    defaultVatRate: 0,
    defaultType: "expense",
    sectors: ["construction"],
  },
  {
    key: "permits",
    nl: "Spoed-vergunningen",
    en: "Emergency Permits",
    icon: FileText,
    emoji: "📄",
    defaultVatRate: 0,
    defaultType: "expense",
    sectors: ["construction"],
  },
  {
    key: "ppe",
    nl: "Veiligheidsuitrusting",
    en: "PPE",
    icon: Shield,
    emoji: "🦺",
    defaultVatRate: 10,
    defaultType: "expense",
    sectors: ["construction"],
  },
  {
    key: "heavy_transport",
    nl: "Zwaar Transport",
    en: "Heavy Transport",
    icon: Truck,
    emoji: "🚛",
    defaultVatRate: 10,
    defaultType: "expense",
    sectors: ["construction"],
  },
  {
    key: "material_advance",
    nl: "Materiaal-voorschot",
    en: "Material Advance",
    icon: Package,
    emoji: "🧱",
    defaultVatRate: 10,
    defaultType: "income",
    sectors: ["construction"],
  },
  {
    key: "regie_work",
    nl: "Regiewerk",
    en: "Regie Work",
    icon: Wrench,
    emoji: "🔧",
    defaultVatRate: 10,
    defaultType: "income",
    sectors: ["construction"],
  },
  {
    key: "material",
    nl: "Materialen",
    en: "Materials",
    icon: Package,
    emoji: "📦",
    defaultVatRate: 10,
    defaultType: "expense",
    sectors: ["construction"],
  },
];

const TRANSPORT_CATEGORIES: CategoryDef[] = [
  {
    key: "fuel",
    nl: "Brandstof",
    en: "Fuel",
    icon: Droplet,
    emoji: "⛽",
    defaultVatRate: 5,
    defaultType: "expense",
    sectors: ["transport"],
  },
  {
    key: "tire_maintenance",
    nl: "Banden/Onderhoud",
    en: "Tire/Maintenance",
    icon: Wrench,
    emoji: "🔧",
    defaultVatRate: 10,
    defaultType: "expense",
    sectors: ["transport"],
  },
  {
    key: "police_fines",
    nl: "Politieboetes",
    en: "Police Fines",
    icon: AlertCircle,
    emoji: "🚔",
    defaultVatRate: 0,
    defaultType: "expense",
    sectors: ["transport"],
  },
  {
    key: "backhaul_income",
    nl: "Retourvracht",
    en: "Backhaul Income",
    icon: Truck,
    emoji: "↩️",
    defaultVatRate: 10,
    defaultType: "income",
    sectors: ["transport"],
  },
  {
    key: "storage_income",
    nl: "Opslag Inkomsten",
    en: "Storage Income",
    icon: Archive,
    emoji: "🏭",
    defaultVatRate: 10,
    defaultType: "income",
    sectors: ["transport"],
  },
];

const HOSPITALITY_CATEGORIES: CategoryDef[] = [
  {
    key: "gas_ogane",
    nl: "Ogane Gas",
    en: "Gas (Ogane)",
    icon: Flame,
    emoji: "🔥",
    defaultVatRate: 5,
    defaultType: "expense",
    sectors: ["hospitality"],
  },
  {
    key: "ice_water",
    nl: "Ijs/Water Inkoop",
    en: "Ice/Water",
    icon: Droplets,
    emoji: "💧",
    defaultVatRate: 5,
    defaultType: "expense",
    sectors: ["hospitality"],
  },
  {
    key: "sab_license",
    nl: "SAB Slijtvergunning",
    en: "SAB License",
    icon: FileText,
    emoji: "📜",
    defaultVatRate: 0,
    defaultType: "expense",
    sectors: ["hospitality"],
  },
  {
    key: "blackout_spoilage",
    nl: "Blackout Bederf",
    en: "Blackout Spoilage",
    icon: Zap,
    emoji: "⚡",
    defaultVatRate: 0,
    defaultType: "expense",
    sectors: ["hospitality"],
  },
  {
    key: "service_charge",
    nl: "Service Charge",
    en: "Service Charge",
    icon: Utensils,
    emoji: "🍽️",
    defaultVatRate: 10,
    defaultType: "income",
    sectors: ["hospitality"],
  },
  {
    key: "room_rental",
    nl: "Zaalverhuur",
    en: "Room Rental",
    icon: Home,
    emoji: "🏛️",
    defaultVatRate: 10,
    defaultType: "income",
    sectors: ["hospitality"],
  },
];

export const ALL_BUSINESS_CATEGORIES: CategoryDef[] = [
  ...SHARED_PERSONAL,
  ...RETAIL_CATEGORIES,
  ...SERVICES_CATEGORIES,
  ...CONSTRUCTION_CATEGORIES,
  ...TRANSPORT_CATEGORIES,
  ...HOSPITALITY_CATEGORIES,
];

export function getCategoriesForSector(sector: BusinessSector, type?: TxType): CategoryDef[] {
  const filtered = ALL_BUSINESS_CATEGORIES.filter(
    (c) => c.sectors.includes(sector) || c.sectors.length === 0,
  );
  if (type) return filtered.filter((c) => c.defaultType === type);
  return filtered;
}

export function getCategoryDef(key: CategoryKey): CategoryDef | undefined {
  return ALL_BUSINESS_CATEGORIES.find((c) => c.key === key);
}

export interface SectorMeta {
  sector: BusinessSector;
  nl: string;
  en: string;
  emoji: string;
  description: string;
  kpiLabels: { nl: string; en: string }[];
}

export const SECTOR_META: SectorMeta[] = [
  {
    sector: "retail",
    nl: "Retail & Handel",
    en: "Retail & Trade",
    emoji: "🏪",
    description: "Winkels, importeurs en handelsbedrijven",
    kpiLabels: [
      { nl: "Vervangingswaarde Marge", en: "Replacement Value Margin" },
      { nl: "Voorraadwaarde", en: "Inventory Value" },
    ],
  },
  {
    sector: "services",
    nl: "Dienstverlening",
    en: "Services",
    emoji: "💼",
    description: "IT, Legal, Creatieve diensten en consultancy",
    kpiLabels: [
      { nl: "Uurtarief Efficiency", en: "Hourly Rate Efficiency" },
      { nl: "Klantloyaliteit", en: "Client Retention" },
    ],
  },
  {
    sector: "construction",
    nl: "Techniek & Bouw",
    en: "Construction & Engineering",
    emoji: "🏗️",
    description: "Bouwbedrijven, technici en aannemers",
    kpiLabels: [
      { nl: "Projectmarge", en: "Project Margin" },
      { nl: "Cashflow Status", en: "Cashflow Status" },
    ],
  },
  {
    sector: "transport",
    nl: "Transport & Logistiek",
    en: "Transport & Logistics",
    emoji: "🚚",
    description: "Vrachtvervoer, taxi en logistieke diensten",
    kpiLabels: [
      { nl: "Brandstofkosten", en: "Fuel Cost" },
      { nl: "Onderhoudsratio", en: "Maintenance Ratio" },
    ],
  },
  {
    sector: "hospitality",
    nl: "Horeca & Toerisme",
    en: "Hospitality & Tourism",
    emoji: "🍽️",
    description: "Restaurants, hotels, snacks en cateringbedrijven",
    kpiLabels: [
      { nl: "F&B Ratio", en: "F&B Ratio" },
      { nl: "Bederf %", en: "Spoilage %" },
    ],
  },
];

export function getSectorMeta(sector: BusinessSector): SectorMeta {
  return SECTOR_META.find((s) => s.sector === sector)!;
}
