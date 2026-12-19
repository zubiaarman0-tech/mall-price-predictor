import { CurrencyCode } from "../types";

export function formatPrice(amount: number, currency: CurrencyCode): string {
  const zeroDecimals = currency === "JPY" || currency === "INR";
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: zeroDecimals ? 0 : 2,
      maximumFractionDigits: zeroDecimals ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(zeroDecimals ? 0 : 2)}`;
  }
}

export function formatCompactPrice(amount: number, currency: CurrencyCode): string {
  const symbols: Record<CurrencyCode, string> = {
    USD: "$",
    EUR: "€",
    INR: "₹",
    GBP: "£",
    JPY: "¥",
  };
  const sym = symbols[currency] ?? "";
  if (Math.abs(amount) >= 1000) {
    return `${sym}${(amount / 1000).toFixed(1)}k`;
  }
  if (currency === "JPY" || currency === "INR") {
    return `${sym}${Math.round(amount)}`;
  }
  return `${sym}${amount.toFixed(0)}`;
}

export function percentChange12w(forecast: number[]): number {
  if (!forecast || forecast.length < 2) return 0;
  const first = forecast[0];
  const last = forecast[forecast.length - 1];
  if (!first || first <= 0) return 0;
  return ((last - first) / first) * 100;
}
