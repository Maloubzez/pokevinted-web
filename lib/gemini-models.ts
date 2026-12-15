import { createHash } from "node:crypto";

export const FIXED_GEMINI_MODELS: readonly string[] = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.6-flash",
  "gemini-4-hydrogen",
];

export const RETRY_503_MODELS: readonly string[] = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
];

export const MODEL_404_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours for 404 / deprecated

const unavailableModelsCache = new Map<string, Map<string, number>>();

/**
 * Strips leading "models/" prefix and whitespace from a Gemini model identifier.
 */
export function normalizeModelId(rawName: string): string {
  return rawName.trim().replace(/^models\//i, "");
}

function hashApiKey(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex").slice(0, 16);
}

/**
 * Marks a model as unavailable in memory (6h for 404/deprecated, 10m for 503/timeout)
 * so subsequent cards in a batch skip straight to the next working model.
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
 * Builds the exact ordered, deduplicated list of candidate models:
 * 1. `process.env.GEMINI_MODEL` (only if set)
 * 2. `gemini-3.5-flash-lite` (500 RPD / 15 RPM)
 * 3. `gemini-3.1-flash-lite` (500 RPD / 15 RPM)
 * 4. `gemini-3.6-flash` (fallback)
 * 5. `gemini-4-hydrogen` (fallback)
 */
export function buildCandidateModelList(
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
  for (const model of FIXED_GEMINI_MODELS) {
    pushUnique(model);
  }

  return ordered;
}

export interface ApiErrorInfo {
  status: number;
  message: string;
  shouldFallback: boolean;
  isAuthError: boolean;
  isNotFound: boolean;
  isOverloaded503: boolean;
  isTimeoutOrOverloaded: boolean;
  isInvalidArgument: boolean;
}

/**
 * Serializes an error completely (including non-enumerable Error fields) without truncation for server logs.
 */
export function serializeErrorForLog(err: unknown): string {
  try {
    if (err instanceof Error) {
      const ownProps: Record<string, unknown> = {};
      for (const key of Object.getOwnPropertyNames(err)) {
        ownProps[key] = (err as unknown as Record<string, unknown>)[key];
      }
      return JSON.stringify(ownProps);
    }
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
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
      isOverloaded503: false,
      isTimeoutOrOverloaded: false,
      isInvalidArgument: false,
    };
  }

  const isInvalidArgument =
    status === 400 ||
    lowered.includes("invalid_argument") ||
    lowered.includes("invalid argument");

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

  const isOverloaded503 =
    status === 503 ||
    lowered.includes("503") ||
    lowered.includes("unavailable") ||
    lowered.includes("high demand") ||
    lowered.includes("overloaded");

  const isTimeoutOrOverloaded = isTimeout || isOverloaded503;

  const isTransientServer = isTimeoutOrOverloaded || status === 500 || status === 502;

  if (isNotFound && status === 500) {
    status = 404;
  } else if (isQuotaOrRateLimit && status === 500) {
    status = 429;
  } else if (isInvalidArgument && status === 500) {
    status = 400;
  } else if (isTimeout && status === 500) {
    status = 504;
  } else if (isOverloaded503 && status === 500) {
    status = 503;
  }

  return {
    status,
    message: isTimeout && !detailedMessage ? "Délai d'attente dépassé (15s)." : detailedMessage,
    shouldFallback:
      isNotFound || isQuotaOrRateLimit || isTransientServer || isInvalidArgument,
    isAuthError: false,
    isNotFound,
    isOverloaded503,
    isTimeoutOrOverloaded,
    isInvalidArgument,
  };
}
