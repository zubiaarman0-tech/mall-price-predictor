import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = "gemini-helium";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

const ALLOWED_CURRENCIES = new Set(["USD", "EUR", "INR", "GBP", "JPY"]);
const ALLOWED_SCENARIOS = new Set(["Boom", "Normal", "Recession"]);
const ALLOWED_TIERS = new Set(["Budget", "Standard", "Premium"]);
const ALLOWED_TRENDS = new Set(["up", "down", "stable"]);

const PREDICTION_SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      description: "List of 5 to 8 typical items sold in this shop with price predictions.",
      items: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description: "Concise item name.",
          },
          predictedPrice: {
            type: "number",
            description: "Predicted current retail price in the requested currency.",
          },
          low: {
            type: "number",
            description: "Lower bound of the confidence range in the requested currency.",
          },
          high: {
            type: "number",
            description: "Upper bound of the confidence range in the requested currency.",
          },
          trend: {
            type: "string",
            enum: ["up", "down", "stable"],
            description: "Expected 12-week price direction.",
          },
          reason: {
            type: "string",
            description: "One short sentence explaining the trend.",
          },
          explanation: {
            type: "string",
            description: "2-3 concise sentences explaining the pricing drivers (seasonality, quality tier, economy scenario, demand).",
          },
          forecast12w: {
            type: "array",
            items: { type: "number" },
            description: "Exactly 12 weekly predicted prices starting from next week.",
          },
        },
        required: [
          "name",
          "predictedPrice",
          "low",
          "high",
          "trend",
          "reason",
          "explanation",
          "forecast12w",
        ],
      },
    },
  },
  required: ["items"],
};

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function roundForCurrency(value: number, currency: string): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  if (currency === "JPY" || currency === "INR") {
    return Math.round(value);
  }
  return Math.round(value * 100) / 100;
}

function normalizeItems(rawItems: unknown, currency: string) {
  if (!Array.isArray(rawItems)) return [];
  return rawItems.slice(0, 8).map((entry) => {
    const obj = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
    const rawPrice = Number(obj.predictedPrice);
    const predictedPrice = roundForCurrency(Number.isFinite(rawPrice) ? Math.max(0.01, rawPrice) : 1, currency);
    const rawLow = Number(obj.low);
    const rawHigh = Number(obj.high);
    const low = roundForCurrency(
      Number.isFinite(rawLow) ? Math.max(0.01, Math.min(rawLow, predictedPrice)) : predictedPrice * 0.9,
      currency
    );
    const high = roundForCurrency(
      Number.isFinite(rawHigh) ? Math.max(rawHigh, predictedPrice) : predictedPrice * 1.1,
      currency
    );
    const trendCandidate = sanitizeString(obj.trend, 16).toLowerCase();
    const trend = ALLOWED_TRENDS.has(trendCandidate) ? trendCandidate : "stable";

    const rawForecast = Array.isArray(obj.forecast12w) ? obj.forecast12w : [];
    const forecast12w: number[] = [];
    for (let i = 0; i < 12; i++) {
      const point = Number(rawForecast[i]);
      if (Number.isFinite(point) && point > 0) {
        forecast12w.push(roundForCurrency(point, currency));
      } else {
        forecast12w.push(predictedPrice);
      }
    }

    return {
      name: sanitizeString(obj.name, 80) || "Store Item",
      predictedPrice,
      low,
      high,
      trend,
      reason: sanitizeString(obj.reason, 180) || "Seasonal demand keeps prices steady.",
      explanation:
        sanitizeString(obj.explanation, 500) ||
        "This estimate weighs typical retail margins, seasonal demand, and the selected economic scenario.",
      forecast12w,
    };
  });
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getErrorStatus(err: unknown): number {
  if (!err || typeof err !== "object") return 500;
  const e = err as Record<string, unknown>;
  if (typeof e.status === "number") return e.status;
  if (typeof e.statusCode === "number") return e.statusCode;
  if (typeof e.code === "number") return e.code;
  const msg = String(e.message ?? "");
  if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED")) return 429;
  if (msg.includes("403") || msg.includes("PERMISSION_DENIED")) return 403;
  if (msg.includes("400") || msg.includes("API_KEY_INVALID")) return 400;
  if (msg.includes("404") || msg.includes("NOT_FOUND")) return 404;
  return 500;
}

function formatFriendlyError(err: unknown, status: number): string {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  if (status === 403 || status === 400) {
    if (msg.includes("API_KEY") || msg.includes("PERMISSION_DENIED")) {
      return "Please check your GEMINI_API_KEY in Settings > Secrets and try again.";
    }
  }
  if (status === 429) {
    return "Rate limit reached. Please wait a moment and retry.";
  }
  if (status === 404) {
    return "The prediction model could not be reached. Please try again.";
  }
  return "Could not generate price predictions right now. Please try again.";
}

async function runPrediction(params: {
  shopName: string;
  shopType: string;
  items: string[];
  currency: string;
  month: string;
  economy: string;
  qualityTier: string;
  demandLevel: string;
  variationSeed?: number;
}) {
  const itemListText =
    params.items.length > 0
      ? params.items.join(", ")
      : `Choose 6 typical retail items sold in a ${params.shopType}.`;

  const variationNote =
    params.variationSeed && params.variationSeed > 0
      ? `Refresh run #${params.variationSeed}: produce a freshly reasoned independent market estimate.`
      : "";

  const prompt = [
    `Predict realistic retail prices for items sold in this shopping mall store.`,
    `Shop Name: ${params.shopName}`,
    `Shop Category: ${params.shopType}`,
    `Target Items: ${itemListText}`,
    `Currency: ${params.currency} (all numeric prices must be realistic amounts in ${params.currency})`,
    `Season / Month: ${params.month}`,
    `Economy Scenario: ${params.economy}`,
    `Quality Tier: ${params.qualityTier}`,
    `Local Mall Demand Level: ${params.demandLevel}`,
    variationNote,
    `Return ONLY valid JSON matching the schema with 5 to 8 items.`,
    `For every item: ensure low <= predictedPrice <= high, provide a crisp 1-sentence reason for the trend, a 2-3 sentence explanation for "Why this price?", and exactly 12 realistic weekly price points in forecast12w that align with the trend direction.`,
  ]
    .filter(Boolean)
    .join("\n");

  const systemInstruction =
    "You are an experienced retail pricing analyst for multi-floor shopping malls. Produce grounded, realistic, internally consistent consumer retail price estimates in the requested currency. Keep reasons punchy (under 18 words) and explanations clear and plain-spoken.";

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: "low",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: PREDICTION_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error("Empty model response");
      }
      const parsed = JSON.parse(rawText) as { items?: unknown };
      const normalized = normalizeItems(parsed.items, params.currency);
      if (normalized.length === 0) {
        throw new Error("Model returned no items");
      }
      return normalized;
    } catch (err) {
      lastError = err;
      const status = getErrorStatus(err);
      if (status === 400 || status === 403 || status === 404) {
        break;
      }
      if (attempt < 2) {
        await sleep(500 * Math.pow(2, attempt));
      }
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.post("/api/predict", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.",
        });
        return;
      }

      const body = (req.body && typeof req.body === "object" ? req.body : {}) as Record<string, unknown>;
      const shopName = sanitizeString(body.shopName, 80);
      const shopType = sanitizeString(body.shopType, 100) || shopName;
      if (!shopName) {
        res.status(400).json({ error: "shopName is required." });
        return;
      }

      const currencyCandidate = sanitizeString(body.currency, 8).toUpperCase();
      const currency = ALLOWED_CURRENCIES.has(currencyCandidate) ? currencyCandidate : "USD";

      const month = sanitizeString(body.month, 32) || "December (Winter)";

      const economyCandidate = sanitizeString(body.economy, 24);
      const economy = ALLOWED_SCENARIOS.has(economyCandidate) ? economyCandidate : "Normal";

      const qualityCandidate = sanitizeString(body.qualityTier, 24);
      const qualityTier = ALLOWED_TIERS.has(qualityCandidate) ? qualityCandidate : "Standard";

      const demandLevel = sanitizeString(body.demandLevel, 40) || "Moderate";

      const rawItems = Array.isArray(body.items) ? body.items : [];
      const items = rawItems
        .map((it) => sanitizeString(it, 60))
        .filter(Boolean)
        .slice(0, 8);

      const variationSeed =
        typeof body.variationSeed === "number" && Number.isFinite(body.variationSeed)
          ? Math.floor(body.variationSeed)
          : 0;

      const predictedItems = await runPrediction({
        shopName,
        shopType,
        items,
        currency,
        month,
        economy,
        qualityTier,
        demandLevel,
        variationSeed,
      });

      res.json({
        items: predictedItems,
        currency,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const status = getErrorStatus(err);
      console.error("Prediction API error:", err);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: formatFriendlyError(err, status),
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build not found");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Mall Price Predictor running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
