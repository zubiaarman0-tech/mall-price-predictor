import { useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, ChevronDown, ChevronUp, Heart } from "lucide-react";
import { CurrencyCode, PredictedItem } from "../types";
import { formatPrice, percentChange12w } from "../utils/currency";
import { Sparkline } from "./Sparkline";

interface PriceCardProps {
  item: PredictedItem;
  currency: CurrencyCode;
  isFavorite: boolean;
  onToggleFavorite: (itemName: string) => void;
}

export function PriceCard({
  item,
  currency,
  isFavorite,
  onToggleFavorite,
}: PriceCardProps) {
  const [expanded, setExpanded] = useState(false);
  const deltaPct = percentChange12w(item.forecast12w);

  const trendMeta =
    item.trend === "up"
      ? {
          icon: ArrowUpRight,
          label: "Rising",
          textClass: "text-[#be123c]",
        }
      : item.trend === "down"
        ? {
            icon: ArrowDownRight,
            label: "Falling",
            textClass: "text-[#047857]",
          }
        : {
            icon: ArrowRight,
            label: "Stable",
            textClass: "text-[#475569]",
          };

  const TrendIcon = trendMeta.icon;

  return (
    <article className="border-b-2 border-[#eadcc9] py-4 last:border-b-0 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-[15px] font-bold text-[#3a2e2b]">
              {item.name}
            </h3>
            <button
              type="button"
              onClick={() => onToggleFavorite(item.name)}
              aria-label={isFavorite ? `Remove ${item.name} from favorites` : `Save ${item.name} to favorites`}
              aria-pressed={isFavorite}
              className="p-0.5 text-[#b59f92] hover:text-[#e11d48] transition-colors shrink-0 cursor-pointer"
            >
              <Heart
                className="h-4 w-4"
                fill={isFavorite ? "#e11d48" : "none"}
                stroke={isFavorite ? "#e11d48" : "currentColor"}
              />
            </button>
          </div>

          <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <span className="font-mono text-xl font-bold tabular-nums text-[#3a2e2b]">
              {formatPrice(item.predictedPrice, currency)}
            </span>
            <span className="font-mono text-xs tabular-nums text-[#7b675b]">
              Range {formatPrice(item.low, currency)} – {formatPrice(item.high, currency)}
            </span>
          </div>

          <div className="mt-2 flex items-start gap-1.5 text-xs">
            <TrendIcon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${trendMeta.textClass}`} />
            <p className="leading-snug text-[#5a4a41]">
              <span className={`font-bold ${trendMeta.textClass}`}>
                {trendMeta.label}
                {Math.abs(deltaPct) >= 0.5
                  ? ` (${deltaPct > 0 ? "+" : ""}${deltaPct.toFixed(1)}%)`
                  : ""}
              </span>
              <span className="mx-1.5 text-[#b59f92]" aria-hidden="true">
                ·
              </span>
              <span>{item.reason}</span>
            </p>
          </div>
        </div>

        <Sparkline
          values={item.forecast12w}
          trend={item.trend}
          currency={currency}
        />
      </div>

      <div className="mt-2.5">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#7c5c4a] hover:text-[#3a2e2b] transition-colors cursor-pointer"
        >
          <span>Why this price?</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        {expanded && (
          <div className="mt-2 rounded-xl border-2 border-[#e6d7c6] bg-[#fff5e8] px-3.5 py-2.5 text-xs leading-relaxed text-[#4f4038]">
            {item.explanation}
          </div>
        )}
      </div>
    </article>
  );
}
