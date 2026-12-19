import React, { useRef, useState } from "react";
import { Trash2, Plus, RotateCcw, Check } from "lucide-react";
import { ShopHotspot } from "../types";

interface HotspotEditorProps {
  hotspots: ShopHotspot[];
  selectedEditId: string | null;
  onSelectEditId: (id: string | null) => void;
  onChangeHotspots: (next: ShopHotspot[]) => void;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

const ACCENT_CHOICES = [
  "#60a5fa",
  "#34d399",
  "#f59e0b",
  "#fbbf24",
  "#a78bfa",
  "#fb7185",
  "#f472b6",
  "#38bdf8",
  "#2dd4bf",
  "#f87171",
  "#4ade80",
  "#fb923c",
];

type DragMode =
  | { kind: "create"; startX: number; startY: number; curX: number; curY: number }
  | {
      kind: "move";
      id: string;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
    }
  | {
      kind: "resize";
      id: string;
      startX: number;
      startY: number;
      origW: number;
      origH: number;
      origX: number;
      origY: number;
    };

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

export function HotspotEditor({
  hotspots,
  selectedEditId,
  onSelectEditId,
  onChangeHotspots,
  containerRef,
}: HotspotEditorProps) {
  const [drag, setDrag] = useState<DragMode | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  function toPercent(clientX: number, clientY: number): { px: number; py: number } {
    const el = containerRef.current ?? overlayRef.current;
    if (!el) return { px: 0, py: 0 };
    const rect = el.getBoundingClientRect();
    const px = clamp(((clientX - rect.left) / rect.width) * 100, 0, 100);
    const py = clamp(((clientY - rect.top) / rect.height) * 100, 0, 100);
    return { px, py };
  }

  function handleCanvasPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { px, py } = toPercent(e.clientX, e.clientY);
    setDrag({ kind: "create", startX: px, startY: py, curX: px, curY: py });
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!drag) return;
    const { px, py } = toPercent(e.clientX, e.clientY);

    if (drag.kind === "create") {
      setDrag({ ...drag, curX: px, curY: py });
      return;
    }

    if (drag.kind === "move") {
      const dx = px - drag.startX;
      const dy = py - drag.startY;
      onChangeHotspots(
        hotspots.map((h) => {
          if (h.id !== drag.id) return h;
          return {
            ...h,
            x: round1(clamp(drag.origX + dx, 0, 100 - h.width)),
            y: round1(clamp(drag.origY + dy, 0, 100 - h.height)),
          };
        })
      );
      return;
    }

    if (drag.kind === "resize") {
      const newW = clamp(px - drag.origX, 4, 100 - drag.origX);
      const newH = clamp(py - drag.origY, 4, 100 - drag.origY);
      onChangeHotspots(
        hotspots.map((h) => {
          if (h.id !== drag.id) return h;
          return {
            ...h,
            width: round1(newW),
            height: round1(newH),
          };
        })
      );
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!drag) return;
    if (drag.kind === "create") {
      const x = round1(Math.min(drag.startX, drag.curX));
      const y = round1(Math.min(drag.startY, drag.curY));
      const width = round1(Math.abs(drag.curX - drag.startX));
      const height = round1(Math.abs(drag.curY - drag.startY));
      if (width >= 4 && height >= 4) {
        const id = `shop-${Date.now()}`;
        const color = ACCENT_CHOICES[hotspots.length % ACCENT_CHOICES.length];
        const created: ShopHotspot = {
          id,
          name: `New Shop ${hotspots.length + 1}`,
          category: "Specialty retail store",
          floor: y < 33 ? "Floor 3" : y < 66 ? "Floor 2" : "Floor 1",
          demandLevel: "Moderate",
          accentColor: color,
          x,
          y,
          width,
          height,
          defaultItems: [],
        };
        onChangeHotspots([...hotspots, created]);
        onSelectEditId(id);
      }
    }
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore if capture already released
    }
    setDrag(null);
  }

  const previewRect =
    drag && drag.kind === "create"
      ? {
          left: Math.min(drag.startX, drag.curX),
          top: Math.min(drag.startY, drag.curY),
          width: Math.abs(drag.curX - drag.startX),
          height: Math.abs(drag.curY - drag.startY),
        }
      : null;

  return (
    <>
      {/* Interactive overlay sitting directly over the mall image */}
      <div
        ref={overlayRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="absolute inset-0 z-20 cursor-crosshair select-none touch-none bg-[#3a2e2b]/15"
      >
        {hotspots.map((hotspot) => {
          const isCurrent = hotspot.id === selectedEditId;
          return (
            <div
              key={hotspot.id}
              onPointerDown={(e) => {
                e.stopPropagation();
                onSelectEditId(hotspot.id);
                const { px, py } = toPercent(e.clientX, e.clientY);
                e.currentTarget.parentElement?.setPointerCapture(e.pointerId);
                setDrag({
                  kind: "move",
                  id: hotspot.id,
                  startX: px,
                  startY: py,
                  origX: hotspot.x,
                  origY: hotspot.y,
                });
              }}
              style={{
                left: `${hotspot.x}%`,
                top: `${hotspot.y}%`,
                width: `${hotspot.width}%`,
                height: `${hotspot.height}%`,
                borderColor: isCurrent ? "#f59e0b" : hotspot.accentColor,
                backgroundColor: isCurrent
                  ? "rgba(251, 191, 36, 0.25)"
                  : `${hotspot.accentColor}2e`,
              }}
              className="absolute cursor-move rounded-lg border-[3px] border-dashed flex items-start justify-start p-1.5"
            >
              <span className="pointer-events-none truncate max-w-full rounded bg-[#fffaf2] border-2 border-[#3a2e2b] px-1.5 py-0.5 text-[10px] font-bold text-[#3a2e2b]">
                {hotspot.name}
              </span>

              {/* Bottom-right resize handle */}
              <div
                title="Drag to resize"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectEditId(hotspot.id);
                  const { px, py } = toPercent(e.clientX, e.clientY);
                  e.currentTarget.parentElement?.parentElement?.setPointerCapture(e.pointerId);
                  setDrag({
                    kind: "resize",
                    id: hotspot.id,
                    startX: px,
                    startY: py,
                    origX: hotspot.x,
                    origY: hotspot.y,
                    origW: hotspot.width,
                    origH: hotspot.height,
                  });
                }}
                className="absolute -bottom-2 -right-2 h-5 w-5 cursor-nwse-resize rounded-md border-2 border-[#3a2e2b] bg-[#fbbf24] shadow-[0_1px_0_0_#3a2e2b]"
              />
            </div>
          );
        })}

        {previewRect && (
          <div
            style={{
              left: `${previewRect.left}%`,
              top: `${previewRect.top}%`,
              width: `${previewRect.width}%`,
              height: `${previewRect.height}%`,
            }}
            className="pointer-events-none absolute rounded-lg border-[3px] border-dashed border-[#f59e0b] bg-[#fbbf24]/25"
          />
        )}
      </div>
    </>
  );
}

interface HotspotInspectorProps {
  hotspots: ShopHotspot[];
  selectedEditId: string | null;
  onSelectEditId: (id: string | null) => void;
  onChangeHotspots: (next: ShopHotspot[]) => void;
  onResetDefaults: () => void;
  onCloseEditor: () => void;
}

export function HotspotInspector({
  hotspots,
  selectedEditId,
  onSelectEditId,
  onChangeHotspots,
  onResetDefaults,
  onCloseEditor,
}: HotspotInspectorProps) {
  const [newItemText, setNewItemText] = useState("");
  const selected = hotspots.find((h) => h.id === selectedEditId) ?? null;

  function updateSelected(patch: Partial<ShopHotspot>) {
    if (!selected) return;
    onChangeHotspots(
      hotspots.map((h) => (h.id === selected.id ? { ...h, ...patch } : h))
    );
  }

  function deleteSelected() {
    if (!selected) return;
    onChangeHotspots(hotspots.filter((h) => h.id !== selected.id));
    onSelectEditId(null);
  }

  function addItem() {
    if (!selected || !newItemText.trim()) return;
    updateSelected({
      defaultItems: [...selected.defaultItems, newItemText.trim()].slice(0, 8),
    });
    setNewItemText("");
  }

  function removeItem(idx: number) {
    if (!selected) return;
    updateSelected({
      defaultItems: selected.defaultItems.filter((_, i) => i !== idx),
    });
  }

  return (
    <div className="pixel-panel mt-4 bg-[#fffaf2] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#e6d7c6] pb-4">
        <div>
          <h2 className="font-pixel text-xs sm:text-sm text-[#3a2e2b]">
            Hotspot Editor
          </h2>
          <p className="mt-1.5 text-sm text-[#6e5c52]">
            Drag on empty space in the image to draw a new shop box. Drag any box to move it or its yellow corner handle to resize.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onResetDefaults}
            className="pixel-btn inline-flex items-center gap-1.5 bg-[#fef3e7] px-3 py-2 text-xs font-bold text-[#3a2e2b] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset defaults
          </button>
          <button
            type="button"
            onClick={onCloseEditor}
            className="pixel-btn inline-flex items-center gap-1.5 bg-[#bbf7d0] px-3.5 py-2 text-xs font-bold text-[#3a2e2b] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            Done editing
          </button>
        </div>
      </div>

      {!selected ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[#6e5c52]">
          <span>Select a shop box on the image above to rename, resize, edit items, or delete it.</span>
          <span className="font-mono text-xs font-semibold tabular-nums text-[#3a2e2b]">
            {hotspots.length} shops saved locally
          </span>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold text-[#5a4a41]">Shop name</span>
                <input
                  type="text"
                  value={selected.name}
                  onChange={(e) => updateSelected({ name: e.target.value })}
                  className="mt-1 w-full rounded-lg border-2 border-[#3a2e2b] bg-white px-3 py-2 text-sm font-medium text-[#3a2e2b] focus:outline-none focus:ring-2 focus:ring-[#f59e0b]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-[#5a4a41]">Floor</span>
                <input
                  type="text"
                  value={selected.floor}
                  onChange={(e) => updateSelected({ floor: e.target.value })}
                  className="mt-1 w-full rounded-lg border-2 border-[#3a2e2b] bg-white px-3 py-2 text-sm font-medium text-[#3a2e2b] focus:outline-none focus:ring-2 focus:ring-[#f59e0b]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold text-[#5a4a41]">Shop category</span>
                <input
                  type="text"
                  value={selected.category}
                  onChange={(e) => updateSelected({ category: e.target.value })}
                  className="mt-1 w-full rounded-lg border-2 border-[#3a2e2b] bg-white px-3 py-2 text-sm font-medium text-[#3a2e2b] focus:outline-none focus:ring-2 focus:ring-[#f59e0b]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-[#5a4a41]">Demand level</span>
                <select
                  value={selected.demandLevel}
                  onChange={(e) =>
                    updateSelected({
                      demandLevel: e.target.value as ShopHotspot["demandLevel"],
                    })
                  }
                  className="mt-1 w-full rounded-lg border-2 border-[#3a2e2b] bg-white px-3 py-2 text-sm font-medium text-[#3a2e2b] focus:outline-none focus:ring-2 focus:ring-[#f59e0b]"
                >
                  <option value="Low">Low</option>
                  <option value="Moderate">Moderate</option>
                  <option value="High">High</option>
                  <option value="Peak">Peak</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="font-mono text-xs tabular-nums text-[#6e5c52]">
                x: {selected.x}% · y: {selected.y}% · w: {selected.width}% · h: {selected.height}%
              </div>
              <button
                type="button"
                onClick={deleteSelected}
                className="pixel-btn inline-flex items-center gap-1.5 bg-[#fecdd3] px-3 py-1.5 text-xs font-bold text-[#881337] whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete shop
              </button>
            </div>
          </div>

          <div>
            <span className="text-xs font-bold text-[#5a4a41]">
              Typical items (optional, up to 8)
            </span>
            <p className="mt-0.5 text-xs text-[#6e5c52]">
              Leave empty to let the prediction engine pick typical items for this category.
            </p>

            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                placeholder="Add item name..."
                value={newItemText}
                onChange={(e) => setNewItemText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addItem();
                  }
                }}
                className="flex-1 rounded-lg border-2 border-[#3a2e2b] bg-white px-3 py-2 text-sm text-[#3a2e2b] focus:outline-none focus:ring-2 focus:ring-[#f59e0b]"
              />
              <button
                type="button"
                onClick={addItem}
                disabled={selected.defaultItems.length >= 8}
                className="pixel-btn inline-flex items-center gap-1 bg-[#fde68a] px-3 py-2 text-xs font-bold text-[#3a2e2b] disabled:opacity-50 cursor-pointer shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            {selected.defaultItems.length > 0 && (
              <ul className="mt-3 divide-y divide-[#ebdcca] border-t border-[#ebdcca]">
                {selected.defaultItems.map((item, idx) => (
                  <li
                    key={`${item}-${idx}`}
                    className="flex items-center justify-between gap-2 py-1.5 text-sm text-[#3a2e2b]"
                  >
                    <span className="truncate">{item}</span>
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      className="text-xs font-semibold text-[#b91c1c] hover:underline shrink-0 cursor-pointer"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
