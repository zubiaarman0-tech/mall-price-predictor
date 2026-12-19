import { AlertCircle, Coins, Download, RefreshCw, X } from "lucide-react";
import { PredictedItem, PredictionSettings, ShopHotspot } from "../types";
import { formatPrice, percentChange12w } from "../utils/currency";
import { PriceCard } from "./PriceCard";

interface PredictionPanelProps {
  shop: ShopHotspot | null;
  items: PredictedItem[];
  loading: boolean;
  error: string | null;
  settings: PredictionSettings;
  favorites: Set<string>;
  onToggleFavorite: (itemName: string) => void;
  onClose: () => void;
  onPredictAgain: () => void;
  onExportCsv: () => void;
}

function getSummaryStats(items: PredictedItem[]) {
  if (items.length === 0) return null;
  const highestPriced = items.reduce((best, cur) =>
    cur.predictedPrice > best.predictedPrice ? cur : best
  );

  const biggestRise = items.reduce((best, cur) => {
    const curDelta = percentChange12w(cur.forecast12w);
    const bestDelta = percentChange12w(best.forecast12w);
    return curDelta > bestDelta ? cur : best;
  });

  // Best-value item: lowest price positioned closest to the low end of its range
  const bestValue = items.reduce((best, cur) => {
    const curSpread = cur.high > cur.low ? (cur.predictedPrice - cur.low) / (cur.high - cur.low) : 0.5;
    const bestSpread = best.high > best.low ? (best.predictedPrice - best.low) / (best.high - best.low) : 0.5;
    const curScore = cur.predictedPrice * (0.7 + curSpread * 0.6);
    const bestScore = best.predictedPrice * (0.7 + bestSpread * 0.6);
    return curScore < bestScore ? cur : best;
  });

  return {
    highestPriced,
    biggestRise,
    biggestRisePct: percentChange12w(biggestRise.forecast12w),
    bestValue,
  };
}

export function PredictionPanel({
  shop,
  items,
  loading,
  error,
  settings,
  favorites,
  onToggleFavorite,
  onClose,
  onPredictAgain,
  onExportCsv,
}: PredictionPanelProps) {
  const isOpen = Boolean(shop);
  const summary = !loading && !error ? getSummaryStats(items) : null;

  return (
    <>
      {/* Backdrop overlay on mobile/tablet so bottom sheet dismisses naturally */}
      {isOpen && (
        <div
          onClick={onClose}
          aria-hidden="true"
          className="fixed inset-0 z-30 bg-[#3a2e2b]/35 lg:hidden transition-opacity"
        />
      )}

      <aside
        aria-label={shop ? `${shop.name} price predictions` : "Price prediction panel"}
        className={`fixed z-40 flex flex-col bg-[#fffaf2] border-[#3a2e2b] shadow-[-6px_0_0_0_rgba(58,46,43,0.16)] transition-transform duration-200 ease-out
          inset-x-0 bottom-0 max-h-[84vh] rounded-t-3xl border-t-[3px] border-x-[3px]
          lg:inset-y-0 lg:left-auto lg:right-0 lg:w-[460px] lg:max-h-none lg:rounded-t-none lg:rounded-l-3xl lg:border-t-[3px] lg:border-b-[3px] lg:border-l-[3px] lg:border-r-0
          ${isOpen ? "translate-y-0 lg:translate-x-0" : "translate-y-full lg:translate-y-0 lg:translate-x-full pointer-events-none"}`}
      >
        {shop && (
          <>
            {/* Mobile grab handle */}
            <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-[#d8c4ae] lg:hidden" />

            {/* Panel header */}
            <div
              className="flex items-start justify-between gap-3 border-b-[3px] border-[#3a2e2b] px-5 py-4 lg:rounded-tl-3xl"
              style={{ backgroundColor: `${shop.accentColor}26` }}
            >
              <div className="min-w-0">
                <h2 className="font-pixel text-sm leading-snug text-[#3a2e2b] break-words">
                  {shop.name}
                </h2>
                <p className="mt-1.5 text-xs font-medium text-[#5a4a41]">
                  {shop.floor}
                  <span className="mx-1.5 text-[#9a867b]" aria-hidden="true">·</span>
                  Demand: {shop.demandLevel}
                  <span className="mx-1.5 text-[#9a867b]" aria-hidden="true">·</span>
                  {settings.qualityTier}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close price panel"
                className="pixel-btn inline-flex h-9 w-9 items-center justify-center bg-[#fffaf2] text-[#3a2e2b] shrink-0 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Action bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#eadcc9] bg-[#fff5e8] px-5 py-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5a4a41]">
                <Coins className="h-4 w-4 text-[#d97706]" />
                <span>{settings.economy}</span>
                <span className="text-[#b59f92]" aria-hidden="true">·</span>
                <span>{settings.month.split(" ")[0]}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onPredictAgain}
                  disabled={loading}
                  className="pixel-btn inline-flex items-center gap-1.5 bg-[#fde68a] px-3 py-1.5 text-xs font-bold text-[#3a2e2b] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                  Predict again
                </button>
                <button
                  type="button"
                  onClick={onExportCsv}
                  disabled={loading || items.length === 0}
                  className="pixel-btn inline-flex items-center gap-1.5 bg-[#dbeafe] px-3 py-1.5 text-xs font-bold text-[#1e3a8a] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {/* Summary card (Highest priced / Biggest rise / Best value) */}
              {summary && (
                <div className="mb-4 grid grid-cols-3 gap-2 rounded-2xl border-2 border-[#3a2e2b] bg-[#fef3e7] p-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#7b675b]">
                      Highest priced
                    </div>
                    <div className="mt-0.5 truncate text-xs font-bold text-[#3a2e2b]">
                      {summary.highestPriced.name}
                    </div>
                    <div className="font-mono text-xs font-semibold tabular-nums text-[#3a2e2b]">
                      {formatPrice(summary.highestPriced.predictedPrice, settings.currency)}
                    </div>
                  </div>
                  <div className="min-w-0 border-x border-[#e2cfb9] px-2">
                    <div className="text-[11px] font-bold text-[#7b675b]">
                      Biggest rise
                    </div>
                    <div className="mt-0.5 truncate text-xs font-bold text-[#3a2e2b]">
                      {summary.biggestRise.name}
                    </div>
                    <div className="font-mono text-xs font-semibold tabular-nums text-[#be123c]">
                      {summary.biggestRisePct > 0 ? "+" : ""}
                      {summary.biggestRisePct.toFixed(1)}%
                    </div>
                  </div>
                  <div className="min-w-0 pl-1">
                    <div className="text-[11px] font-bold text-[#7b675b]">
                      Best value
                    </div>
                    <div className="mt-0.5 truncate text-xs font-bold text-[#3a2e2b]">
                      {summary.bestValue.name}
                    </div>
                    <div className="font-mono text-xs font-semibold tabular-nums text-[#047857]">
                      {formatPrice(summary.bestValue.predictedPrice, settings.currency)}
                    </div>
                  </div>
                </div>
              )}

              {/* Loading skeleton state */}
              {loading && (
                <div className="space-y-4" aria-busy="true" aria-label="Loading predictions">
                  <div className="grid grid-cols-3 gap-2 rounded-2xl border-2 border-[#eadcc9] bg-[#faf3e8] p-3">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="space-y-2 animate-pulse">
                        <div className="h-3 w-16 rounded bg-[#e6d7c6]" />
                        <div className="h-3.5 w-20 rounded bg-[#dfd0be]" />
                        <div className="h-3.5 w-14 rounded bg-[#e6d7c6]" />
                      </div>
                    ))}
                  </div>
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <div
                      key={idx}
                      className="flex items-start justify-between gap-3 border-b-2 border-[#eadcc9] py-4 animate-pulse"
                    >
                      <div className="flex-1 space-y-2">
                        <div className="h-4 w-36 rounded bg-[#dfd0be]" />
                        <div className="h-6 w-28 rounded bg-[#e6d7c6]" />
                        <div className="h-3.5 w-full max-w-[240px] rounded bg-[#ede1d2]" />
                      </div>
                      <div className="h-10 w-[132px] rounded-lg bg-[#ede1d2]" />
                    </div>
                  ))}
                </div>
              )}

              {/* Error state with Retry button */}
              {!loading && error && (
                <div className="rounded-2xl border-2 border-[#3a2e2b] bg-[#ffe4e6] p-5 text-center">
                  <AlertCircle className="mx-auto h-8 w-8 text-[#be123c]" />
                  <p className="mt-2 font-pixel text-[11px] text-[#881337]">
                    Prediction failed
                  </p>
                  <p className="mt-2 text-sm text-[#6b2135]">{error}</p>
                  <button
                    type="button"
                    onClick={onPredictAgain}
                    className="pixel-btn mt-4 inline-flex items-center gap-1.5 bg-[#fffaf2] px-4 py-2 text-xs font-bold text-[#3a2e2b] cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry prediction
                  </button>
                </div>
              )}

              {/* Predicted items */}
              {!loading && !error && items.length > 0 && (
                <div>
                  {items.map((item) => (
                    <PriceCard
                      key={`${shop.id}-${item.name}`}
                      item={item}
                      currency={settings.currency}
                      isFavorite={favorites.has(`${shop.id}::${item.name}`)}
                      onToggleFavorite={onToggleFavorite}
                    />
                  ))}
                </div>
              )}

              <p className="mt-4 pt-3 border-t border-[#eadcc9] text-[11px] text-[#7b675b] text-center">
                Predictions are AI-generated estimates, not real market data.
              </p>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
