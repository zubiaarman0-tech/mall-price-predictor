import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, Coins, Pencil, Upload } from "lucide-react";
import { DEFAULT_HOTSPOTS, DEFAULT_MALL_IMAGE } from "./data/defaultShops";
import {
  CachedPrediction,
  PredictionSettings,
  ShopHotspot,
} from "./types";
import { ControlsBar } from "./components/ControlsBar";
import { MallImage } from "./components/MallImage";
import { HotspotInspector } from "./components/HotspotEditor";
import { PredictionPanel } from "./components/PredictionPanel";
import { CompareView } from "./components/CompareView";
import { exportPredictionsCsv } from "./utils/csv";

const HOTSPOTS_STORAGE_KEY = "mall-price-predictor.hotspots.v1";
const FAVORITES_STORAGE_KEY = "mall-price-predictor.favorites.v1";
const CACHE_STORAGE_KEY = "mall-price-predictor.cache.v1";

function loadHotspots(): ShopHotspot[] {
  try {
    const raw = localStorage.getItem(HOTSPOTS_STORAGE_KEY);
    if (!raw) return DEFAULT_HOTSPOTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // fall back to defaults
  }
  return DEFAULT_HOTSPOTS;
}

function loadFavorites(): Set<string> {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((v): v is string => typeof v === "string"));
    }
  } catch {
    // ignore
  }
  return new Set();
}

function loadCache(): Record<string, CachedPrediction> {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return parsed as Record<string, CachedPrediction>;
    }
  } catch {
    // ignore
  }
  return {};
}

function buildCacheKey(shop: ShopHotspot, settings: PredictionSettings): string {
  const itemsKey = shop.defaultItems.join("|");
  return `${shop.id}__${shop.name}__${shop.demandLevel}__${settings.currency}__${settings.month}__${settings.economy}__${settings.qualityTier}__${itemsKey}`;
}

export default function App() {
  const [mallImageSrc, setMallImageSrc] = useState<string>(DEFAULT_MALL_IMAGE);
  const [hotspots, setHotspots] = useState<ShopHotspot[]>(loadHotspots);
  const [favorites, setFavorites] = useState<Set<string>>(loadFavorites);
  const [cache, setCache] = useState<Record<string, CachedPrediction>>(loadCache);

  const [settings, setSettings] = useState<PredictionSettings>({
    currency: "USD",
    month: "December (Holiday)",
    economy: "Normal",
    qualityTier: "Standard",
  });

  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedEditId, setSelectedEditId] = useState<string | null>(null);
  const [isCompareMode, setIsCompareMode] = useState(false);
  const [comparedIds, setComparedIds] = useState<string[]>([]);

  const [loadingShopIds, setLoadingShopIds] = useState<string[]>([]);
  const [errorByShop, setErrorByShop] = useState<Record<string, string | undefined>>({});
  const refreshCountRef = useRef<Record<string, number>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Persist hotspots, favorites, and prediction cache to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(HOTSPOTS_STORAGE_KEY, JSON.stringify(hotspots));
    } catch {
      // ignore storage quota errors
    }
  }, [hotspots]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(Array.from(favorites)));
    } catch {
      // ignore
    }
  }, [favorites]);

  useEffect(() => {
    try {
      const entries = Object.entries(cache).slice(-40);
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch {
      // ignore
    }
  }, [cache]);

  // Revoke object URLs created from uploaded images on unmount/replace
  const objectUrlRef = useRef<string | null>(null);
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const fetchPrediction = useCallback(
    async (
      shop: ShopHotspot,
      targetSettings: PredictionSettings,
      forceRefresh = false
    ) => {
      const key = buildCacheKey(shop, targetSettings);
      if (!forceRefresh && cache[key]) {
        setErrorByShop((prev) => ({ ...prev, [shop.id]: undefined }));
        return;
      }

      const nextSeed = forceRefresh ? (refreshCountRef.current[shop.id] ?? 0) + 1 : 0;
      if (forceRefresh) {
        refreshCountRef.current[shop.id] = nextSeed;
      }

      setLoadingShopIds((prev) => (prev.includes(shop.id) ? prev : [...prev, shop.id]));
      setErrorByShop((prev) => ({ ...prev, [shop.id]: undefined }));

      try {
        const res = await fetch("/api/predict", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            shopName: shop.name,
            shopType: shop.category,
            items: shop.defaultItems,
            currency: targetSettings.currency,
            month: targetSettings.month,
            economy: targetSettings.economy,
            qualityTier: targetSettings.qualityTier,
            demandLevel: shop.demandLevel,
            variationSeed: nextSeed,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as {
          items?: CachedPrediction["items"];
          currency?: CachedPrediction["currency"];
          generatedAt?: string;
          error?: string;
        };

        if (!res.ok || !Array.isArray(data.items) || data.items.length === 0) {
          throw new Error(data.error || "Could not load predictions for this shop.");
        }

        const record: CachedPrediction = {
          items: data.items,
          currency: data.currency ?? targetSettings.currency,
          generatedAt: data.generatedAt ?? new Date().toISOString(),
        };

        setCache((prev) => ({ ...prev, [key]: record }));
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Could not load predictions. Please try again.";
        setErrorByShop((prev) => ({ ...prev, [shop.id]: message }));
      } finally {
        setLoadingShopIds((prev) => prev.filter((id) => id !== shop.id));
      }
    },
    [cache]
  );

  const selectedShop = useMemo(
    () => hotspots.find((h) => h.id === selectedShopId) ?? null,
    [hotspots, selectedShopId]
  );

  const comparedShops = useMemo(
    () =>
      comparedIds
        .map((id) => hotspots.find((h) => h.id === id))
        .filter((s): s is ShopHotspot => Boolean(s)),
    [comparedIds, hotspots]
  );

  // Re-run prediction automatically when settings change for the open shop (or compared shops)
  const settingsSig = `${settings.currency}|${settings.month}|${settings.economy}|${settings.qualityTier}`;
  const prevSettingsSigRef = useRef(settingsSig);
  useEffect(() => {
    if (prevSettingsSigRef.current === settingsSig) return;
    prevSettingsSigRef.current = settingsSig;

    if (selectedShop) {
      void fetchPrediction(selectedShop, settings, false);
    }
    if (isCompareMode) {
      comparedShops.forEach((shop) => {
        if (shop.id !== selectedShop?.id) {
          void fetchPrediction(shop, settings, false);
        }
      });
    }
  }, [settingsSig, selectedShop, isCompareMode, comparedShops, settings, fetchPrediction]);

  function handleSelectShop(shop: ShopHotspot) {
    if (isCompareMode) {
      setComparedIds((prev) => {
        if (prev.includes(shop.id)) {
          return prev.filter((id) => id !== shop.id);
        }
        const next = prev.length >= 3 ? [...prev.slice(1), shop.id] : [...prev, shop.id];
        return next;
      });
      void fetchPrediction(shop, settings, false);
      return;
    }

    setSelectedShopId(shop.id);
    void fetchPrediction(shop, settings, false);
  }

  function handleToggleEditMode() {
    setIsEditMode((prev) => {
      const next = !prev;
      if (next) {
        setSelectedShopId(null);
        setIsCompareMode(false);
      } else {
        setSelectedEditId(null);
      }
      return next;
    });
  }

  function handleToggleCompareMode() {
    setIsCompareMode((prev) => {
      const next = !prev;
      if (next) {
        setIsEditMode(false);
        setSelectedEditId(null);
        setSelectedShopId(null);
        if (comparedIds.length === 0 && hotspots.length >= 2) {
          const initial = selectedShopId
            ? [selectedShopId]
            : [hotspots[1]?.id ?? hotspots[0].id, hotspots[5]?.id ?? hotspots[1].id];
          const unique = Array.from(new Set(initial.filter(Boolean))).slice(0, 3);
          setComparedIds(unique);
          unique.forEach((id) => {
            const target = hotspots.find((h) => h.id === id);
            if (target) void fetchPrediction(target, settings, false);
          });
        }
      }
      return next;
    });
  }

  function handleToggleFavorite(itemName: string) {
    if (!selectedShop) return;
    const favKey = `${selectedShop.id}::${itemName}`;
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(favKey)) {
        next.delete(favKey);
      } else {
        next.add(favKey);
      }
      return next;
    });
  }

  function handleUploadImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(file);
    objectUrlRef.current = nextUrl;
    setMallImageSrc(nextUrl);
    e.target.value = "";
  }

  function handleResetHotspots() {
    setHotspots(DEFAULT_HOTSPOTS);
    setSelectedEditId(null);
    setSelectedShopId(null);
    setComparedIds([]);
  }

  const activePrediction = selectedShop
    ? cache[buildCacheKey(selectedShop, settings)]
    : undefined;

  const predictionsByShopForCompare = useMemo(() => {
    const map: Record<string, CachedPrediction | undefined> = {};
    comparedShops.forEach((shop) => {
      map[shop.id] = cache[buildCacheKey(shop, settings)];
    });
    return map;
  }, [comparedShops, cache, settings]);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar Contract: single-line Brand wordmark — nav links — primary action */}
      <header className="sticky top-0 z-20 border-b-[3px] border-[#3a2e2b] bg-[#fffaf2]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 py-3.5">
          <a
            href="#top"
            className="font-pixel text-[11px] sm:text-sm text-[#3a2e2b] whitespace-nowrap shrink-0 flex items-center gap-2.5"
          >
            <Coins className="h-5 w-5 text-[#f59e0b] shrink-0" />
            <span>Mall Price Predictor</span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-bold text-[#5a4a41]">
            <button
              type="button"
              onClick={handleToggleCompareMode}
              className={`hover:text-[#3a2e2b] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isCompareMode ? "underline underline-offset-4 text-[#3a2e2b]" : ""
              }`}
            >
              Compare shops
            </button>
            <button
              type="button"
              onClick={handleToggleEditMode}
              className={`hover:text-[#3a2e2b] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isEditMode ? "underline underline-offset-4 text-[#3a2e2b]" : ""
              }`}
            >
              Edit hotspots
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="hover:text-[#3a2e2b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Upload image
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleCompareMode}
              className={`pixel-btn inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                isCompareMode ? "bg-[#fde68a] text-[#3a2e2b]" : "bg-[#bbf7d0] text-[#3a2e2b]"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>{isCompareMode ? "Comparing" : "Compare shops"}</span>
            </button>
          </div>
        </div>
      </header>

      <main
        id="top"
        className={`mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 py-5 transition-[padding] duration-200 ${
          selectedShop ? "lg:pr-[484px]" : ""
        }`}
      >
        {/* Mobile workspace actions + intro */}
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-pixel text-sm sm:text-base text-[#3a2e2b] [text-wrap:balance]">
              Click any shop to predict prices
            </h1>
            <p className="mt-1.5 text-sm text-[#6e5c52]">
              Explore 12 stores across 3 floors for instant item estimates and 12-week price trends.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleEditMode}
              className={`pixel-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                isEditMode ? "bg-[#fde68a] text-[#3a2e2b]" : "bg-[#fffaf2] text-[#3a2e2b]"
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              {isEditMode ? "Finish editing" : "Edit hotspots"}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="pixel-btn inline-flex items-center gap-1.5 bg-[#fffaf2] px-3 py-2 text-xs font-bold text-[#3a2e2b] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload image
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadImage}
              className="hidden"
            />
          </div>
        </div>

        {/* Settings Controls Bar */}
        <ControlsBar settings={settings} onChange={setSettings} />

        {/* Interactive Mall Cutaway Image */}
        <div className="mt-5">
          <MallImage
            imageSrc={mallImageSrc}
            hotspots={hotspots}
            selectedShopId={selectedShopId}
            isEditMode={isEditMode}
            isCompareMode={isCompareMode}
            comparedIds={comparedIds}
            selectedEditId={selectedEditId}
            onSelectEditId={setSelectedEditId}
            onSelectShop={handleSelectShop}
            onChangeHotspots={setHotspots}
          />
        </div>

        {/* Hotspot Inspector panel (only when Edit hotspots mode is on) */}
        {isEditMode && (
          <HotspotInspector
            hotspots={hotspots}
            selectedEditId={selectedEditId}
            onSelectEditId={setSelectedEditId}
            onChangeHotspots={setHotspots}
            onResetDefaults={handleResetHotspots}
            onCloseEditor={() => {
              setIsEditMode(false);
              setSelectedEditId(null);
            }}
          />
        )}

        {/* Compare Shops side-by-side chart view */}
        {isCompareMode && (
          <CompareView
            shops={comparedShops}
            predictionsByShop={predictionsByShopForCompare}
            loadingIds={loadingShopIds}
            errorByShop={errorByShop}
            settings={settings}
            onRemoveShop={(id) => setComparedIds((prev) => prev.filter((x) => x !== id))}
            onRetryShop={(shop) => void fetchPrediction(shop, settings, true)}
            onExitCompare={() => setIsCompareMode(false)}
          />
        )}
      </main>

      {/* Slide-in Prediction Panel (desktop right drawer / mobile bottom sheet) */}
      <PredictionPanel
        shop={selectedShop}
        items={activePrediction?.items ?? []}
        loading={selectedShop ? loadingShopIds.includes(selectedShop.id) : false}
        error={selectedShop ? errorByShop[selectedShop.id] ?? null : null}
        settings={settings}
        favorites={favorites}
        onToggleFavorite={handleToggleFavorite}
        onClose={() => setSelectedShopId(null)}
        onPredictAgain={() => {
          if (selectedShop) void fetchPrediction(selectedShop, settings, true);
        }}
        onExportCsv={() => {
          if (selectedShop && activePrediction?.items.length) {
            exportPredictionsCsv(selectedShop, activePrediction.items, settings);
          }
        }}
      />

      {/* Quiet footer disclaimer */}
      <footer className="mt-8 border-t-2 border-[#e6d7c6] bg-[#fffaf2]/70 px-4 py-4 text-center text-xs text-[#6e5c52]">
        Predictions are AI-generated estimates, not real market data.
      </footer>
    </div>
  );
}
