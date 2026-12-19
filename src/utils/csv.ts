import { PredictedItem, PredictionSettings, ShopHotspot } from "../types";

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportPredictionsCsv(
  shop: ShopHotspot,
  items: PredictedItem[],
  settings: PredictionSettings
): void {
  const header = [
    "Shop",
    "Floor",
    "Item",
    "Currency",
    "Predicted Price",
    "Range Low",
    "Range High",
    "Trend",
    "Season/Month",
    "Economy Scenario",
    "Quality Tier",
    "Reason",
    "Explanation",
    ...Array.from({ length: 12 }, (_, i) => `Week ${i + 1}`),
  ];

  const rows = items.map((item) => [
    shop.name,
    shop.floor,
    item.name,
    settings.currency,
    item.predictedPrice,
    item.low,
    item.high,
    item.trend,
    settings.month,
    settings.economy,
    settings.qualityTier,
    item.reason,
    item.explanation,
    ...item.forecast12w.slice(0, 12),
  ]);

  const csvContent = [header, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const slug = shop.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  link.href = url;
  link.download = `${slug || "mall"}-predictions-${settings.currency.toLowerCase()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
