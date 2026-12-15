import { createHash } from "node:crypto";
import type { GoogleGenAI, Model } from "@google/genai";

export const DEFAULT_FALLBACK_MODELS: readonly string[] = [
  "gemini-2.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
  "gemini-3-flash",
];

const MODEL_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
export const MODEL_404_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours for 404 / deprecated
export const MODEL_TRANSIENT_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes for 503 / timeout

const DISCOVERY_TIMEOUT_MS = 4_000;
const MAX_CANDIDATE_MODELS = 5;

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
 * Prioritizes fast, stable, low-latency Flash / Flash-Lite models over heavier 3.x or preview models:
 * - Tier 0: Stable 2.x `flash-lite` (e.g. `gemini-2.5-flash-lite`, `gemini-2.0-flash-lite`)
 * - Tier 1: Stable alias `gemini-flash-lite-latest`
 * - Tier 2: Stable alias `gemini-flash-latest`
 * - Tier 3: Stable 3.x+ `flash-lite` (e.g. `gemini-3-flash-lite`)
 * - Tier 4: Pinned stable `flash-lite` (`gemini-*-flash-lite-001`)
 * - Tier 5: Stable 2.x `flash` (e.g. `gemini-2.5-flash`, `gemini-2.0-flash`)
 * - Tier 6: Stable 3.x+ `flash` (e.g. `gemini-3-flash`, `gemini-3.8-flash`)
 * - Tier 7: Pinned stable non-lite `flash` (`gemini-*-flash-001`)
 * - Tier 8: Preview / experimental `flash-lite`
 * - Tier 9: Preview / experimental `flash`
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
  const pinMatch = id.match(/-(\d{3,})$/);
  const isPinnedRevision = Boolean(pinMatch);
  const revision = pinMatch ? Number.parseInt(pinMatch[1], 10) : 0;

  let tier: number;
  if (isPreviewOrExp) {
    tier = isLite ? 8 : 9;
  } else if (id === "gemini-flash-lite-latest") {
    tier = 1;
  } else if (id === "gemini-flash-latest") {
    tier = 2;
  } else if (isLite) {
    if (isPinnedRevision) {
      tier = 4;
    } else if (major >= 0 && major < 3) {
      tier = 0; // Fast stable 2.x flash-lite (e.g. gemini-2.5-flash-lite)
    } else {
      tier = 3; // Stable 3.x+ flash-lite
    }
  } else {
    if (isPinnedRevision) {
      tier = 7;
    } else if (major >= 0 && major < 3) {
      tier = 5; // Stable 2.x flash
    } else {
      tier = 6; // Heavier 3.x+ flash
    }
  }

  return { tier, major, minor, revision, id };
}

/**
 * Filters, deduplicates, and sorts listed Gemini models from fastest/most reliable Flash to slowest.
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
      return a.id.localeCompare(b.id);
    })
    .map((entry) => entry.id);
}

function hashApiKey(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex").slice(0, 16);
}

/**
 * Discovers active Gemini Flash models via `ai.models.list()` with an in-memory 6h TTL cache
 * and a strict 4s timeout so discovery never delays card analysis.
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
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort(new Error("Délai dépassé lors de la découverte des modèles."));
    }, DISCOVERY_TIMEOUT_MS);

    try {
      const pager = await ai.models.list({
        config: {
          pageSize: 100,
          abortSignal: controller.signal,
        },
      });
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
      clearTimeout(timer);
      inFlightDiscovery.delete(cacheKey);
    }
  })();

  inFlightDiscovery.set(cacheKey, discoveryPromise);
  return discoveryPromise;
}

/**
 * Marks a model as unavailable in memory (6h for 404/deprecated, 10m for 503/timeout)
 * so subsequent cards in a batch skip it immediately.
 */
export function markModelUnavailable(
  apiKey: string,
  modelId: string,
  ttlMs: number = MODEL_404_COOLDOWN_MS
): void {
  const cacheKey = hashApiKey(apiKey);
  const normalized = normalizeModelId(modelId).toLowerCase();
  if (!normalized) return;

  let map = unavailableModelsCache.get(cacheKey);
  if (!map) {
    map = new Map<string, number>();
    unavailableModelsCache.set(cacheKey, map);
  }
  const newExpiry = Date.now() + ttlMs;
  const existingExpiry = map.get(normalized) ?? 0;
  if (newExpiry > existingExpiry) {
    map.set(normalized, newExpiry);
  }
}

/**
 * Returns the set of lowercased model IDs currently in cooldown/unavailable for this API key.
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
 * 2. Dynamically discovered fast Flash / Flash-Lite models (sorted fastest-first)
 * 3. Built-in fast fallback list (`gemini-2.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-flash-latest`, `gemini-3-flash`)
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
  isNotFound: boolean;
  isTimeoutOrOverloaded: boolean;
  isThinkingUnsupported: boolean;
}

/**
 * Extracts HTTP status, exact human-readable API error message, and retry/cooldown classification.
 */
export function inspectGeminiError(err: unknown): ApiErrorInfo {
  let status = 500;
  const errorName = err instanceof Error ? err.name : "";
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

  const lowered = `${errorName} ${detailedMessage} ${rawMessage}`.toLowerCase();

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
      isNotFound: false,
      isTimeoutOrOverloaded: false,
      isThinkingUnsupported: false,
    };
  }

  const isThinkingUnsupported =
    status === 400 &&
    (lowered.includes("thinking") || lowered.includes("thinking_budget"));

  const isNotFound =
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

  const isTimeout =
    errorName === "AbortError" ||
    errorName === "TimeoutError" ||
    status === 408 ||
    status === 504 ||
    lowered.includes("abort") ||
    lowered.includes("timeout") ||
    lowered.includes("timed out") ||
    lowered.includes("délai dépassé");

  const isOverloaded =
    status === 503 ||
    lowered.includes("503") ||
    lowered.includes("unavailable") ||
    lowered.includes("high demand") ||
    lowered.includes("overloaded");

  const isTimeoutOrOverloaded = isTimeout || isOverloaded;

  const isTransientServer = isTimeoutOrOverloaded || status === 500 || status === 502;

  if (isNotFound && status === 500) {
    status = 404;
  } else if (isQuotaOrRateLimit && status === 500) {
    status = 429;
  } else if (isTimeout && status === 500) {
    status = 504;
  } else if (isOverloaded && status === 500) {
    status = 503;
  }

  return {
    status,
    message: isTimeout && !detailedMessage ? "Délai d'attente dépassé (9s)." : detailedMessage,
    shouldFallback: isNotFound || isQuotaOrRateLimit || isTransientServer,
    isAuthError: false,
    isNotFound,
    isTimeoutOrOverloaded,
    isThinkingUnsupported,
  };
}
