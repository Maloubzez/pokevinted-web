import { createHash } from "node:crypto";
import type { GoogleGenAI, Model } from "@google/genai";

export const DEFAULT_FALLBACK_MODELS: readonly string[] = [
  "gemini-3-flash",
  "gemini-2.5-flash-lite",
  "gemini-flash-latest",
];

const MODEL_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const MAX_CANDIDATE_MODELS = 10;

// Exclude specialized/non-multimodal-JSON models (audio, image gen, embedding, live, TTS, etc.)
const EXCLUDED_MODEL_TOKEN_REGEX =
  /(^|-)(audio|tts|image|imagen|veo|embedding|embed|live|dialog|robotics|computer|thinking|aqa|tuning|customtools|video|speech|music|lyria|gemma)(-|$)/i;

interface CachedModelsEntry {
  models: string[];
  expiresAt: number;
}

const discoveryCache = new Map<string, CachedModelsEntry>();
const inFlightDiscovery = new Map<string, Promise<string[]>>();
const unavailableModelsCache = new Map<string, Map<string, number>>();

/**
 * Strips leading "models/" prefix and whitespace from a Gemini model identifier.
 */
export function normalizeModelId(rawName: string): string {
  return rawName.trim().replace(/^models\//i, "");
}

/**
 * Checks whether a listed Model supports the `generateContent` action.
 */
export function supportsGenerateContent(model: Model): boolean {
  const actions = model.supportedActions;
  if (!Array.isArray(actions) || actions.length === 0) {
    // Some endpoints omit supportedActions; keep only if name passes strict Gemini Flash filter
    return true;
  }
  return actions.some((action) => action.toLowerCase() === "generatecontent");
}

/**
 * Keeps only Gemini Flash models suitable for vision -> structured JSON `generateContent`.
 */
export function isEligibleFlashModel(modelId: string): boolean {
  const normalized = normalizeModelId(modelId).toLowerCase();
  if (!normalized.startsWith("gemini-")) return false;
  if (!/(^|-)flash(-|$)/i.test(normalized)) return false;
  if (EXCLUDED_MODEL_TOKEN_REGEX.test(normalized)) return false;
  return true;
}

interface ParsedModelRank {
  tier: number;
  major: number;
  minor: number;
  revision: number;
  id: string;
}

/**
 * Computes a deterministic sort key:
 * - Tier 0: Stable `gemini-<ver>-flash` (no lite, no preview/exp, no pinned -001 suffix)
 * - Tier 1: Stable alias `gemini-flash-latest`
 * - Tier 2: Pinned stable `gemini-<ver>-flash-001`
 * - Tier 3: Stable `gemini-<ver>-flash-lite`
 * - Tier 4: Stable alias `gemini-flash-lite-latest` or pinned `gemini-<ver>-flash-lite-001`
 * - Tier 5: Preview / experimental `gemini-<ver>-flash-preview*` / `*-exp*` (non-lite)
 * - Tier 6: Preview / experimental `lite` variants
 *
 * Within each tier, models are sorted by descending version (major, minor, revision).
 */
function parseModelRank(modelId: string): ParsedModelRank {
  const id = normalizeModelId(modelId).toLowerCase();

  const versionMatch = id.match(/^gemini-(\d+)(?:\.(\d+))?(?=-|$)/);
  const major = versionMatch ? Number.parseInt(versionMatch[1], 10) : -1;
  const minor =
    versionMatch && versionMatch[2] ? Number.parseInt(versionMatch[2], 10) : 0;

  const isLite = /(^|-)lite(-|$)/.test(id);
  const isPreviewOrExp = /(^|-)(preview|exp|experimental|beta|alpha)(-|$)/.test(
    id
  );
  const isLatestAlias = id === "gemini-flash-latest" || id === "gemini-flash-lite-latest";
  const pinMatch = id.match(/-(\d{3,})$/);
  const isPinnedRevision = Boolean(pinMatch);
  const revision = pinMatch ? Number.parseInt(pinMatch[1], 10) : 0;

  let tier: number;
  if (!isLite && !isPreviewOrExp) {
    if (major >= 0 && !isPinnedRevision) {
      tier = 0; // e.g. gemini-3-flash, gemini-2.5-flash
    } else if (isLatestAlias) {
      tier = 1; // gemini-flash-latest
    } else {
      tier = 2; // e.g. gemini-2.5-flash-001
    }
  } else if (isLite && !isPreviewOrExp) {
    if (major >= 0 && !isPinnedRevision) {
      tier = 3; // e.g. gemini-3-flash-lite, gemini-2.5-flash-lite
    } else {
      tier = 4; // gemini-flash-lite-latest, gemini-2.5-flash-lite-001
    }
  } else if (!isLite) {
    tier = 5; // e.g. gemini-3-flash-preview
  } else {
    tier = 6; // e.g. gemini-3-flash-lite-preview
  }

  return { tier, major, minor, revision, id };
}

/**
 * Filters, deduplicates, and sorts listed Gemini models from highest-priority Flash to lowest.
 */
export function selectAndSortFlashModels(models: Iterable<Model>): string[] {
  const uniqueIds = new Set<string>();

  for (const model of models) {
    if (!model.name) continue;
    if (!supportsGenerateContent(model)) continue;
    const normalized = normalizeModelId(model.name);
    if (!isEligibleFlashModel(normalized)) continue;
    uniqueIds.add(normalized);
  }

  return Array.from(uniqueIds)
    .map((id) => parseModelRank(id))
    .sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier;
      if (a.major !== b.major) return b.major - a.major;
      if (a.minor !== b.minor) return b.minor - a.minor;
      if (a.revision !== b.revision) return b.revision - a.revision;
      return b.id.localeCompare(a.id);
    })
    .map((entry) => entry.id);
}

function hashApiKey(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex").slice(0, 16);
}

/**
 * Discovers active Gemini Flash models via `ai.models.list()` with an in-memory 6h TTL cache.
 * Falls back gracefully to an empty array (so default fallback models are used) if listing fails.
 */
export async function getDiscoveredFlashModels(
  ai: GoogleGenAI,
  apiKey: string
): Promise<string[]> {
  const cacheKey = hashApiKey(apiKey);
  const now = Date.now();
  const cached = discoveryCache.get(cacheKey);

  if (cached && cached.expiresAt > now) {
    return cached.models;
  }

  const existingInFlight = inFlightDiscovery.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const discoveryPromise = (async () => {
    try {
      const pager = await ai.models.list({ config: { pageSize: 100 } });
      const rawModels: Model[] = [];
      for await (const model of pager) {
        rawModels.push(model);
      }

      const sorted = selectAndSortFlashModels(rawModels);
      if (sorted.length > 0) {
        discoveryCache.set(cacheKey, {
          models: sorted,
          expiresAt: Date.now() + MODEL_CACHE_TTL_MS,
        });
      }
      return sorted;
    } catch (error) {
      console.warn(
        "[PokéVinted] Impossible de lister dynamiquement les modèles Gemini, utilisation de la liste de secours :",
        error instanceof Error ? error.message : error
      );
      return cached?.models ?? [];
    } finally {
      inFlightDiscovery.delete(cacheKey);
    }
  })();

  inFlightDiscovery.set(cacheKey, discoveryPromise);
  return discoveryPromise;
}

/**
 * Marks a model as unavailable (e.g. 404 / deprecated for this API key) in memory for 6 hours
 * so subsequent cards in a batch skip it immediately without redundant 404 round-trips.
 */
export function markModelUnavailable(apiKey: string, modelId: string): void {
  const cacheKey = hashApiKey(apiKey);
  const normalized = normalizeModelId(modelId).toLowerCase();
  if (!normalized) return;

  let map = unavailableModelsCache.get(cacheKey);
  if (!map) {
    map = new Map<string, number>();
    unavailableModelsCache.set(cacheKey, map);
  }
  map.set(normalized, Date.now() + MODEL_CACHE_TTL_MS);
}

/**
 * Returns the set of lowercased model IDs currently marked unavailable for this API key.
 */
export function getUnavailableModels(apiKey: string): Set<string> {
  const cacheKey = hashApiKey(apiKey);
  const map = unavailableModelsCache.get(cacheKey);
  const active = new Set<string>();
  if (!map) return active;

  const now = Date.now();
  for (const [modelId, expiresAt] of map.entries()) {
    if (expiresAt > now) {
      active.add(modelId);
    } else {
      map.delete(modelId);
    }
  }
  return active;
}

/**
 * Builds the deduplicated cascade of candidate models:
 * 1. Optional `envModelOverride` (`process.env.GEMINI_MODEL`)
 * 2. Dynamically discovered active Flash models (sorted best-first)
 * 3. Built-in default fallback list (`gemini-3-flash`, `gemini-2.5-flash-lite`, `gemini-flash-latest`)
 */
export function buildCandidateModelList(
  discoveredModels: readonly string[],
  envModelOverride?: string,
  unavailableModels?: ReadonlySet<string>
): string[] {
  const ordered: string[] = [];
  const seen = new Set<string>();

  const pushUnique = (raw?: string, allowUnavailable = false) => {
    if (!raw) return;
    const id = normalizeModelId(raw);
    if (!id) return;
    const key = id.toLowerCase();
    if (!allowUnavailable && unavailableModels?.has(key)) return;
    if (seen.has(key)) return;
    seen.add(key);
    ordered.push(id);
  };

  pushUnique(envModelOverride, true);
  for (const model of discoveredModels) {
    pushUnique(model);
  }
  for (const fallback of DEFAULT_FALLBACK_MODELS) {
    pushUnique(fallback);
  }

  return ordered.slice(0, MAX_CANDIDATE_MODELS);
}

export interface ApiErrorInfo {
  status: number;
  message: string;
  shouldFallback: boolean;
  isAuthError: boolean;
}

/**
 * Extracts HTTP status, exact human-readable API error message, and whether the
 * error should trigger fallback to the next candidate model.
 */
export function inspectGeminiError(err: unknown): ApiErrorInfo {
  let status = 500;
  const rawMessage =
    err instanceof Error ? err.message : String(err || "Erreur API Gemini inconnue.");

  if (typeof err === "object" && err !== null) {
    const maybeStatus =
      (err as { status?: unknown; statusCode?: unknown; code?: unknown }).status ??
      (err as { statusCode?: unknown }).statusCode ??
      (err as { code?: unknown }).code;
    if (typeof maybeStatus === "number" && maybeStatus >= 400 && maybeStatus < 600) {
      status = maybeStatus;
    }
  }

  // @google/genai often embeds JSON payload inside Error.message: `{"error":{"code":404,"message":"..."}}`
  let detailedMessage = rawMessage.trim();
  const jsonStart = detailedMessage.indexOf("{");
  if (jsonStart >= 0) {
    try {
      const parsed = JSON.parse(detailedMessage.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
        message?: string;
      };
      if (parsed?.error) {
        if (
          typeof parsed.error.code === "number" &&
          parsed.error.code >= 400 &&
          parsed.error.code < 600
        ) {
          status = parsed.error.code;
        }
        if (typeof parsed.error.message === "string" && parsed.error.message.trim()) {
          const statusTag = parsed.error.status ? `[${parsed.error.status}] ` : "";
          detailedMessage = `${statusTag}${parsed.error.message.trim()}`;
        }
      } else if (typeof parsed?.message === "string" && parsed.message.trim()) {
        detailedMessage = parsed.message.trim();
      }
    } catch {
      // Keep rawMessage as-is when not valid JSON
    }
  }

  const lowered = `${detailedMessage} ${rawMessage}`.toLowerCase();

  const isAuthError =
    status === 401 ||
    status === 403 ||
    lowered.includes("api_key_invalid") ||
    lowered.includes("api key not valid") ||
    lowered.includes("invalid api key") ||
    lowered.includes("permission_denied");

  if (isAuthError) {
    return {
      status: status === 403 ? 403 : 401,
      message: detailedMessage,
      shouldFallback: false,
      isAuthError: true,
    };
  }

  const isNotFoundOrUnsupported =
    status === 404 ||
    lowered.includes("not_found") ||
    lowered.includes("not found") ||
    lowered.includes("is not found for api version") ||
    lowered.includes("not supported for generatecontent") ||
    lowered.includes("deprecated") ||
    lowered.includes("no longer available");

  const isQuotaOrRateLimit =
    status === 429 ||
    lowered.includes("resource_exhausted") ||
    lowered.includes("quota") ||
    lowered.includes("rate limit") ||
    lowered.includes("too many requests");

  const isTransientServer =
    status === 503 ||
    status === 500 ||
    lowered.includes("unavailable") ||
    lowered.includes("overloaded");

  if (isNotFoundOrUnsupported && status === 500) {
    status = 404;
  } else if (isQuotaOrRateLimit && status === 500) {
    status = 429;
  } else if (isTransientServer && status === 500 && lowered.includes("503")) {
    status = 503;
  }

  return {
    status,
    message: detailedMessage,
    shouldFallback:
      isNotFoundOrUnsupported || isQuotaOrRateLimit || isTransientServer,
    isAuthError: false,
  };
}
