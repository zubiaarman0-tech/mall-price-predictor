export type CurrencyCode = "USD" | "EUR" | "INR" | "GBP" | "JPY";
export type EconomyScenario = "Boom" | "Normal" | "Recession";
export type QualityTier = "Budget" | "Standard" | "Premium";
export type PriceTrend = "up" | "down" | "stable";

export interface ShopHotspot {
  id: string;
  name: string;
  category: string;
  floor: string;
  demandLevel: "Low" | "Moderate" | "High" | "Peak";
  defaultItems: string[];
  accentColor: string;
  // Percentage-based coordinates relative to the mall image (0-100)
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PredictedItem {
  name: string;
  predictedPrice: number;
  low: number;
  high: number;
  trend: PriceTrend;
  reason: string;
  explanation: string;
  forecast12w: number[];
}

export interface PredictionSettings {
  currency: CurrencyCode;
  month: string;
  economy: EconomyScenario;
  qualityTier: QualityTier;
}

export interface CachedPrediction {
  items: PredictedItem[];
  currency: CurrencyCode;
  generatedAt: string;
}

export const CURRENCIES: { code: CurrencyCode; symbol: string; label: string }[] = [
  { code: "USD", symbol: "$", label: "USD ($)" },
  { code: "EUR", symbol: "€", label: "EUR (€)" },
  { code: "INR", symbol: "₹", label: "INR (₹)" },
  { code: "GBP", symbol: "£", label: "GBP (£)" },
  { code: "JPY", symbol: "¥", label: "JPY (¥)" },
];

export const MONTHS: string[] = [
  "January (Winter)",
  "February (Winter)",
  "March (Spring)",
  "April (Spring)",
  "May (Spring)",
  "June (Summer)",
  "July (Summer)",
  "August (Summer)",
  "September (Autumn)",
  "October (Autumn)",
  "November (Holiday)",
  "December (Holiday)",
];

export const ECONOMY_SCENARIOS: EconomyScenario[] = ["Boom", "Normal", "Recession"];
export const QUALITY_TIERS: QualityTier[] = ["Budget", "Standard", "Premium"];
