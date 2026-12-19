import { useState } from "react";
import { ShopHotspot } from "../types";

interface HotspotProps {
  hotspot: ShopHotspot;
  isSelected: boolean;
  isCompareMode: boolean;
  isCompared: boolean;
  onSelect: (hotspot: ShopHotspot) => void;
}

export function Hotspot({
  hotspot,
  isSelected,
  isCompareMode,
  isCompared,
  onSelect,
}: HotspotProps) {
  const [hovered, setHovered] = useState(false);

  const active = isSelected || isCompared || hovered;
  const nearTop = hotspot.y < 14;

  return (
    <button
      type="button"
      onClick={() => onSelect(hotspot)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      aria-label={`${hotspot.name} (${hotspot.floor})`}
      aria-pressed={isCompareMode ? isCompared : isSelected}
      style={{
        left: `${hotspot.x}%`,
        top: `${hotspot.y}%`,
        width: `${hotspot.width}%`,
        height: `${hotspot.height}%`,
        borderColor: active ? hotspot.accentColor : "transparent",
        boxShadow: active
          ? `0 0 0 3px #3a2e2b, 0 0 22px 4px ${hotspot.accentColor}cc, inset 0 0 18px ${hotspot.accentColor}38`
          : "none",
        backgroundColor: isSelected || isCompared
          ? `${hotspot.accentColor}26`
          : hovered
            ? `${hotspot.accentColor}1c`
            : "transparent",
      }}
      className="hotspot-glow absolute cursor-pointer rounded-xl border-[3px] focus-visible:outline-none z-10"
    >
      {/* Subtle always-reachable shop nameplate on hover/selection */}
      {active && (
        <span
          className={`pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border-2 border-[#3a2e2b] bg-[#fffaf2] px-2.5 py-1 text-[11px] font-bold text-[#3a2e2b] shadow-[0_2px_0_0_#3a2e2b] z-30 ${
            nearTop ? "top-2" : "-top-9"
          }`}
        >
          {hotspot.name}
          <span className="mx-1.5 text-[#9a867b]" aria-hidden="true">
            ·
          </span>
          <span className="font-semibold text-[#6e5c52]">{hotspot.floor}</span>
        </span>
      )}

      {/* Corner indicator when selected or picked for comparison */}
      {(isSelected || isCompared) && (
        <span
          className="pointer-events-none absolute bottom-1.5 right-1.5 rounded-md border-2 border-[#3a2e2b] bg-[#fffaf2] px-1.5 py-0.5 text-[10px] font-bold text-[#3a2e2b] shadow-[0_1px_0_0_#3a2e2b]"
        >
          {isCompareMode ? "Comparing" : "Open"}
        </span>
      )}
    </button>
  );
}
