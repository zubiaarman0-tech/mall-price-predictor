import { useEffect, useRef, useState } from "react";
import { Store } from "lucide-react";
import { ShopHotspot } from "../types";
import { Hotspot } from "./Hotspot";
import { HotspotEditor } from "./HotspotEditor";

interface MallImageProps {
  imageSrc: string;
  hotspots: ShopHotspot[];
  selectedShopId: string | null;
  isEditMode: boolean;
  isCompareMode: boolean;
  comparedIds: string[];
  selectedEditId: string | null;
  onSelectEditId: (id: string | null) => void;
  onSelectShop: (hotspot: ShopHotspot) => void;
  onChangeHotspots: (next: ShopHotspot[]) => void;
}

export function MallImage({
  imageSrc,
  hotspots,
  selectedShopId,
  isEditMode,
  isCompareMode,
  comparedIds,
  selectedEditId,
  onSelectEditId,
  onSelectShop,
  onChangeHotspots,
}: MallImageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageSrc]);

  return (
    <div className="pixel-panel overflow-hidden bg-[#f5e7d3] p-2 sm:p-3">
      <div
        ref={containerRef}
        className="relative w-full overflow-hidden rounded-xl border-2 border-[#3a2e2b] bg-[#eedfc9]"
      >
        {!imgFailed ? (
          <img
            src={imageSrc}
            alt="Multi-floor pixel-art shopping mall cutaway"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            draggable={false}
            className="pixel-img block w-full h-auto select-none"
          />
        ) : (
          <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#fef3c7] via-[#fde68a]/50 to-[#fbcfe8]/50 p-6 text-center">
            <Store className="h-12 w-12 text-[#7c5c4a]" />
            <p className="font-pixel text-xs text-[#3a2e2b]">
              Mall image unavailable
            </p>
            <p className="max-w-sm text-sm text-[#6e5c52]">
              Use the Upload image button above to load your own multi-floor shopping mall screenshot.
            </p>
          </div>
        )}

        {/* Clickable hotspots in normal / compare modes */}
        {!isEditMode &&
          hotspots.map((hotspot) => (
            <Hotspot
              key={hotspot.id}
              hotspot={hotspot}
              isSelected={selectedShopId === hotspot.id}
              isCompareMode={isCompareMode}
              isCompared={comparedIds.includes(hotspot.id)}
              onSelect={onSelectShop}
            />
          ))}

        {/* Drag-to-create and resize overlay in edit mode */}
        {isEditMode && (
          <HotspotEditor
            hotspots={hotspots}
            selectedEditId={selectedEditId}
            onSelectEditId={onSelectEditId}
            onChangeHotspots={onChangeHotspots}
            containerRef={containerRef}
          />
        )}
      </div>
    </div>
  );
}
