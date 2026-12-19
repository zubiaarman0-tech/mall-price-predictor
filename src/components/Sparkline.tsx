import { useId } from "react";
import { CurrencyCode, PriceTrend } from "../types";
import { formatPrice } from "../utils/currency";

interface SparklineProps {
  values: number[];
  trend: PriceTrend;
  currency: CurrencyCode;
  width?: number;
  height?: number;
}

export function Sparkline({
  values,
  trend,
  currency,
  width = 132,
  height = 38,
}: SparklineProps) {
  const gradId = useId();
  const points = values.length >= 2 ? values : [0, 0];
  const minVal = Math.min(...points);
  const maxVal = Math.max(...points);
  const range = maxVal - minVal || 1;
  const padX = 6;
  const padY = 6;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = points.map((v, i) => {
    const x = padX + (i / Math.max(points.length - 1, 1)) * innerW;
    const y = padY + innerH - ((v - minVal) / range) * innerH;
    return { x, y, v };
  });

  const strokeColor =
    trend === "up" ? "#be123c" : trend === "down" ? "#047857" : "#475569";
  const fillColor =
    trend === "up" ? "#fb7185" : trend === "down" ? "#34d399" : "#94a3b8";

  const linePath = coords
    .map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${(
    height - padY
  ).toFixed(1)} L${coords[0].x.toFixed(1)},${(height - padY).toFixed(1)} Z`;

  const first = coords[0];
  const last = coords[coords.length - 1];

  return (
    <div
      className="flex flex-col items-end gap-0.5 shrink-0"
      title={`12-week forecast: ${formatPrice(first.v, currency)} → ${formatPrice(last.v, currency)}`}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible"
        role="img"
        aria-label={`12-week price sparkline from ${formatPrice(first.v, currency)} to ${formatPrice(last.v, currency)}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={fillColor} stopOpacity="0.38" />
            <stop offset="100%" stopColor={fillColor} stopOpacity="0.03" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth={2.25}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={first.x} cy={first.y} r={2.4} fill="#fffaf2" stroke={strokeColor} strokeWidth={1.75} />
        <circle cx={last.x} cy={last.y} r={3} fill={strokeColor} stroke="#fffaf2" strokeWidth={1.5} />
      </svg>
      <span className="font-mono text-[10px] tabular-nums text-[#7b675b]">
        W1–W12
      </span>
    </div>
  );
}
