import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertCircle, RefreshCw, X } from "lucide-react";
import { CachedPrediction, PredictionSettings, ShopHotspot } from "../types";
import { formatCompactPrice, formatPrice } from "../utils/currency";

interface CompareViewProps {
  shops: ShopHotspot[];
  predictionsByShop: Record<string, CachedPrediction | undefined>;
  loadingIds: string[];
  errorByShop: Record<string, string | undefined>;
  settings: PredictionSettings;
  onRemoveShop: (shopId: string) => void;
  onRetryShop: (shop: ShopHotspot) => void;
  onExitCompare: () => void;
}

const SERIES_COLORS = ["#60a5fa", "#fb7185", "#34d399"];

export function CompareView({
  shops,
  predictionsByShop,
  loadingIds,
  errorByShop,
  settings,
  onRemoveShop,
  onRetryShop,
  onExitCompare,
}: CompareViewProps) {
  const maxItems = Math.max(
    ...shops.map((s) => predictionsByShop[s.id]?.items.length ?? 0),
    0
  );

  const chartData = Array.from({ length: maxItems }, (_, idx) => {
    const row: Record<string, string | number> = {
      slot: `Item ${idx + 1}`,
    };
    shops.forEach((shop) => {
      const item = predictionsByShop[shop.id]?.items[idx];
      if (item) {
        row[shop.id] = item.predictedPrice;
        row[`${shop.id}_name`] = item.name;
      }
    });
    return row;
  });

  const averages = shops.map((shop, idx) => {
    const list = predictionsByShop[shop.id]?.items ?? [];
    const avg =
      list.length > 0
        ? list.reduce((sum, item) => sum + item.predictedPrice, 0) / list.length
        : 0;
    const min = list.length > 0 ? Math.min(...list.map((i) => i.predictedPrice)) : 0;
    const max = list.length > 0 ? Math.max(...list.map((i) => i.predictedPrice)) : 0;
    return { shop, avg, min, max, count: list.length, color: SERIES_COLORS[idx % 3] };
  });

  return (
    <section className="pixel-panel mt-5 bg-[#fffaf2] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#eadcc9] pb-4">
        <div>
          <h2 className="font-pixel text-xs sm:text-sm text-[#3a2e2b]">
            Compare Shops
          </h2>
          <p className="mt-1.5 text-sm text-[#6e5c52]">
            Click up to 3 shops on the mall map above to compare their predicted item prices side by side.
          </p>
        </div>
        <button
          type="button"
          onClick={onExitCompare}
          className="pixel-btn inline-flex items-center gap-1.5 bg-[#fef3e7] px-3 py-2 text-xs font-bold text-[#3a2e2b] whitespace-nowrap cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
          Exit compare
        </button>
      </div>

      {/* Selected shop summaries */}
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {averages.map(({ shop, avg, min, max, count, color }) => {
          const isLoading = loadingIds.includes(shop.id);
          const err = errorByShop[shop.id];
          return (
            <div
              key={shop.id}
              className="rounded-xl border-2 border-[#3a2e2b] bg-[#fff5e8] p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-sm border-2 border-[#3a2e2b]"
                    style={{ backgroundColor: color }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-sm font-bold text-[#3a2e2b]">
                    {shop.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveShop(shop.id)}
                  aria-label={`Remove ${shop.name} from comparison`}
                  className="text-xs font-semibold text-[#7b675b] hover:text-[#be123c] shrink-0 cursor-pointer"
                >
                  Remove
                </button>
              </div>

              {isLoading ? (
                <div className="mt-3 space-y-2 animate-pulse">
                  <div className="h-5 w-24 rounded bg-[#e6d7c6]" />
                  <div className="h-3.5 w-36 rounded bg-[#ede1d2]" />
                </div>
              ) : err ? (
                <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-[#881337]">
                  <span className="inline-flex items-center gap-1 min-w-0 truncate">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {err}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRetryShop(shop)}
                    className="inline-flex items-center gap-1 font-bold underline shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry
                  </button>
                </div>
              ) : count > 0 ? (
                <div className="mt-2.5">
                  <div className="font-mono text-lg font-bold tabular-nums text-[#3a2e2b]">
                    Avg {formatPrice(avg, settings.currency)}
                  </div>
                  <div className="mt-0.5 font-mono text-xs tabular-nums text-[#6e5c52]">
                    {formatPrice(min, settings.currency)} – {formatPrice(max, settings.currency)}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    {count} items
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}

        {shops.length < 3 && (
          <div className="flex items-center justify-center rounded-xl border-2 border-dashed border-[#bfa892] bg-[#faf3e8] p-4 text-center text-xs font-medium text-[#7b675b]">
            Click another shop on the mall map to add ({shops.length}/3 selected)
          </div>
        )}
      </div>

      {/* Recharts side-by-side bar chart */}
      {shops.length >= 2 && chartData.length > 0 && (
        <div className="mt-5 h-[320px] w-full rounded-2xl border-2 border-[#eadcc9] bg-white p-3">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 12, right: 16, left: 6, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#eadcc9" vertical={false} />
              <XAxis
                dataKey="slot"
                tick={{ fill: "#5a4a41", fontSize: 12, fontWeight: 600 }}
                axisLine={{ stroke: "#3a2e2b", strokeWidth: 2 }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(val) => formatCompactPrice(Number(val), settings.currency)}
                tick={{ fill: "#5a4a41", fontSize: 12 }}
                axisLine={{ stroke: "#3a2e2b", strokeWidth: 2 }}
                tickLine={false}
                width={64}
              />
              <Tooltip
                cursor={{ fill: "#faf3e8" }}
                contentStyle={{
                  backgroundColor: "#fffaf2",
                  border: "2.5px solid #3a2e2b",
                  borderRadius: 12,
                  boxShadow: "0 3px 0 0 #3a2e2b",
                  fontSize: 12,
                }}
                formatter={(value, dataKey, payload) => {
                  const key = String(dataKey ?? "");
                  const shop = shops.find((s) => s.id === key);
                  const rowObj = (payload?.payload ?? {}) as Record<string, unknown>;
                  const itemName = String(rowObj[`${key}_name`] ?? "Item");
                  return [
                    `${formatPrice(Number(value), settings.currency)} (${itemName})`,
                    shop?.name ?? key,
                  ];
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12, fontWeight: 700, paddingTop: 6 }} />
              {shops.map((shop, idx) => (
                <Bar
                  key={shop.id}
                  dataKey={shop.id}
                  name={shop.name}
                  fill={SERIES_COLORS[idx % 3]}
                  stroke="#3a2e2b"
                  strokeWidth={2}
                  radius={[6, 6, 0, 0]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {shops.length < 2 && (
        <p className="mt-4 text-center text-sm text-[#6e5c52]">
          Select at least 2 shops to display the comparison bar chart.
        </p>
      )}
    </section>
  );
}
