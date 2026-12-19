import { Coins } from "lucide-react";
import {
  CURRENCIES,
  CurrencyCode,
  ECONOMY_SCENARIOS,
  EconomyScenario,
  MONTHS,
  PredictionSettings,
  QUALITY_TIERS,
  QualityTier,
} from "../types";

interface ControlsBarProps {
  settings: PredictionSettings;
  onChange: (next: PredictionSettings) => void;
}

export function ControlsBar({ settings, onChange }: ControlsBarProps) {
  function setCurrency(currency: CurrencyCode) {
    onChange({ ...settings, currency });
  }

  function setMonth(month: string) {
    onChange({ ...settings, month });
  }

  function setEconomy(economy: EconomyScenario) {
    onChange({ ...settings, economy });
  }

  function setQuality(qualityTier: QualityTier) {
    onChange({ ...settings, qualityTier });
  }

  return (
    <section
      aria-label="Prediction settings"
      className="pixel-panel-sm bg-[#fffaf2] p-4"
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 xl:items-end">
        {/* Currency selector */}
        <label className="block">
          <span className="flex items-center gap-1.5 text-xs font-bold text-[#5a4a41]">
            <Coins className="h-3.5 w-3.5 text-[#d97706]" />
            Currency
          </span>
          <select
            value={settings.currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="mt-1.5 w-full rounded-xl border-2 border-[#3a2e2b] bg-white px-3 py-2 text-sm font-semibold text-[#3a2e2b] focus:outline-none focus:ring-2 focus:ring-[#f59e0b] cursor-pointer"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        {/* Season / Month selector */}
        <label className="block">
          <span className="block text-xs font-bold text-[#5a4a41]">
            Season & Month
          </span>
          <select
            value={settings.month}
            onChange={(e) => setMonth(e.target.value)}
            className="mt-1.5 w-full rounded-xl border-2 border-[#3a2e2b] bg-white px-3 py-2 text-sm font-semibold text-[#3a2e2b] focus:outline-none focus:ring-2 focus:ring-[#f59e0b] cursor-pointer"
          >
            {MONTHS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>

        {/* Economy scenario segmented control */}
        <div>
          <span className="block text-xs font-bold text-[#5a4a41]">
            Economy Scenario
          </span>
          <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border-2 border-[#3a2e2b] bg-[#f5e7d3] p-1">
            {ECONOMY_SCENARIOS.map((scenario) => {
              const active = settings.economy === scenario;
              return (
                <button
                  key={scenario}
                  type="button"
                  onClick={() => setEconomy(scenario)}
                  aria-pressed={active}
                  className={`rounded-lg px-2 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? scenario === "Boom"
                        ? "bg-[#bbf7d0] text-[#14532d] border-2 border-[#3a2e2b]"
                        : scenario === "Recession"
                          ? "bg-[#fecdd3] text-[#881337] border-2 border-[#3a2e2b]"
                          : "bg-[#fde68a] text-[#3a2e2b] border-2 border-[#3a2e2b]"
                      : "text-[#5a4a41] border-2 border-transparent hover:text-[#3a2e2b]"
                  }`}
                >
                  {scenario}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quality tier segmented control */}
        <div>
          <span className="block text-xs font-bold text-[#5a4a41]">
            Quality Tier
          </span>
          <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border-2 border-[#3a2e2b] bg-[#f5e7d3] p-1">
            {QUALITY_TIERS.map((tier) => {
              const active = settings.qualityTier === tier;
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setQuality(tier)}
                  aria-pressed={active}
                  className={`rounded-lg px-2 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? "bg-[#ddd6fe] text-[#3a2e2b] border-2 border-[#3a2e2b]"
                      : "text-[#5a4a41] border-2 border-transparent hover:text-[#3a2e2b]"
                  }`}
                >
                  {tier}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
