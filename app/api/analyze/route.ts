import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";
import {
  buildCandidateModelList,
  getDiscoveredFlashModels,
  getUnavailableModels,
  inspectGeminiError,
  markModelUnavailable,
  MODEL_404_COOLDOWN_MS,
  MODEL_TRANSIENT_COOLDOWN_MS,
  serializeErrorForLog,
} from "@/lib/gemini-models";
import type {
  AnalysisConfidence,
  AnalyzeApiErrorResponse,
  AnalyzeApiSuccessResponse,
} from "@/lib/types";

export const maxDuration = 60;

const MODEL_REQUEST_TIMEOUT_MS = 25_000;
const TOTAL_ROUTE_BUDGET_MS = 52_000;

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const MAX_BASE64_LENGTH = 5_500_000; // ~4 MB decoded

const SYSTEM_PROMPT = `Tu es un expert absolu du Jeu de Cartes à Collectionner Pokémon (JCC / TCG Pokémon) en français.
Analyse attentivement la photo fournie (nom imprimé en haut, illustration, symbole d'extension, code d'extension en bas à gauche ex: SV03 / SWSH07 / EV04, numéro de carte sur le total, année de copyright et style de bordure/gabarit) afin d'identifier la carte avec une précision maximale.

Règles strictes :
1. cardName : Nom officiel français de la carte (incluant sa mécanique/variante si présente sur la carte : EX, ex, GX, V, VMAX, VSTAR, Niv.X, Turbo, Prime, Radieux, Escouade, M / Méga, etc.). Exemple : "Dracaufeu EX", "Pikachu VMAX", "Noctali ex", "Rayquaza". Ne mets PAS le numéro de carte, ni les PV, ni la rareté.
2. series : Nom exact en français de l'extension / série Pokémon (ex: "Coffre des Dragons", "Évolutions Célestes", "151", "Origine Perdue", "Tempête Argentée", "Zénith Suprême", "Flammes Obsidiennes", "Faille Paradoxe", "Étincelles Déferlantes", "Évolutions Prismatiques", "Set de Base", "Tempête", "Impulsion Turbo"). Ne préfixe PAS avec le nom du bloc. Si c'est une carte Promo, indique par exemple "Promo Écarlate et Violet" ou "Promo Épée et Bouclier".
3. block : Nom exact en français du bloc (ère) Pokémon auquel appartient cette série. Utilise les dénominations françaises usuelles :
   - "Wizards"
   - "EX"
   - "Diamant et Perle"
   - "Platine"
   - "HeartGold & SoulSilver"
   - "L'Appel des Légendes"
   - "Noir & Blanc"
   - "XY"
   - "Soleil et Lune"
   - "Épée et Bouclier"
   - "Écarlate et Violet"
   - "Méga-Évolution"
4. confidence : "high" si tous les éléments sont clairement identifiés, "medium" si le symbole ou la série est déduit d'une photo légèrement floue, "low" si la carte est très difficile à lire.

Si plusieurs cartes sont visibles, analyse la carte principale au premier plan / au centre.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    cardName: {
      type: Type.STRING,
      description:
        "Nom officiel français de la carte Pokémon avec sa variante (ex: Dracaufeu EX, Pikachu VMAX).",
    },
    series: {
      type: Type.STRING,
      description:
        "Nom exact en français de la série ou extension Pokémon (ex: Coffre des Dragons, Évolutions Célestes, 151).",
    },
    block: {
      type: Type.STRING,
      description:
        "Nom exact en français du bloc Pokémon (ex: Noir & Blanc, Épée et Bouclier, Écarlate et Violet, Diamant et Perle).",
    },
    confidence: {
      type: Type.STRING,
      enum: ["high", "medium", "low"],
      description: "Niveau de confiance de l'identification.",
    },
  },
  required: ["cardName", "series", "block", "confidence"],
};

const STRUCTURED_USER_PROMPT =
  "Identifie cette carte Pokémon (nom exact en français, série/extension exacte en français et bloc exact en français) au format JSON demandé.";

const RAW_JSON_USER_PROMPT =
  'Identifie cette carte Pokémon et réponds UNIQUEMENT par un objet JSON brut valide (sans balises Markdown, sans texte avant ni après) au format exact : {"cardName": "...", "series": "...", "block": "...", "confidence": "high" | "medium" | "low"}.';

interface AnalyzeRequestBody {
  imageBase64?: unknown;
  mimeType?: unknown;
}

function normalizeConfidence(value: unknown): AnalysisConfidence {
  if (value === "high" || value === "medium" || value === "low") {
    return value;
  }
  return "medium";
}

function parseJsonResponse(rawText: string): Partial<AnalyzeApiSuccessResponse> | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as Partial<AnalyzeApiSuccessResponse>;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(
          cleaned.slice(start, end + 1)
        ) as Partial<AnalyzeApiSuccessResponse>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callModelWithTimeout(
  ai: GoogleGenAI,
  model: string,
  mimeType: string,
  imageBase64: string,
  timeoutMs: number,
  useStructuredSchema: boolean
) {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(
      new Error(`Délai d'attente dépassé (${Math.round(timeoutMs / 1000)}s) sur ${model}.`)
    );
  }, timeoutMs);

  try {
    return await ai.models.generateContent({
      model,
      contents: [
        {
          inlineData: {
            mimeType,
            data: imageBase64,
          },
        },
        {
          text: useStructuredSchema ? STRUCTURED_USER_PROMPT : RAW_JSON_USER_PROMPT,
        },
      ],
      config: {
        abortSignal: controller.signal,
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.1,
        ...(useStructuredSchema
          ? {
              responseMimeType: "application/json",
              responseSchema: RESPONSE_SCHEMA,
            }
          : {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(
  request: Request
): Promise<NextResponse<AnalyzeApiSuccessResponse | AnalyzeApiErrorResponse>> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "La variable d'environnement GEMINI_API_KEY n'est pas configurée sur le serveur.",
      },
      { status: 500 }
    );
  }

  let body: AnalyzeRequestBody;
  try {
    body = (await request.json()) as AnalyzeRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Corps de requête JSON invalide." },
      { status: 400 }
    );
  }

  const imageBase64 =
    typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
  const mimeType =
    typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "";

  if (!imageBase64) {
    return NextResponse.json(
      { error: "Aucune image fournie pour l'analyse." },
      { status: 400 }
    );
  }

  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return NextResponse.json(
      { error: `Format d'image non pris en charge (${mimeType || "inconnu"}).` },
      { status: 400 }
    );
  }

  if (imageBase64.length > MAX_BASE64_LENGTH) {
    return NextResponse.json(
      { error: "Image trop volumineuse après compression." },
      { status: 413 }
    );
  }

  const routeStartMs = Date.now();

  // Disable slow SDK internal retries (default is 5 attempts up to 60s) and enforce 25s timeout
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: MODEL_REQUEST_TIMEOUT_MS,
      retryOptions: {
        attempts: 1,
      },
    },
  });

  const discoveredModels = await getDiscoveredFlashModels(ai, apiKey);
  const unavailableModels = getUnavailableModels(apiKey);
  const candidateModels = buildCandidateModelList(
    discoveredModels,
    process.env.GEMINI_MODEL,
    unavailableModels
  );

  let lastErrorMessage = "Aucun modèle Gemini disponible n'a pu analyser la carte.";
  let lastErrorStatus = 500;
  let lastModelTried = "";

  for (const model of candidateModels) {
    const remainingBudgetMs = TOTAL_ROUTE_BUDGET_MS - (Date.now() - routeStartMs);
    if (remainingBudgetMs < 2_500) {
      break;
    }

    const attemptTimeoutMs = Math.min(MODEL_REQUEST_TIMEOUT_MS, remainingBudgetMs);
    lastModelTried = model;

    try {
      let response;
      try {
        response = await callModelWithTimeout(
          ai,
          model,
          mimeType,
          imageBase64,
          attemptTimeoutMs,
          true
        );
      } catch (firstErr: unknown) {
        const firstInfo = inspectGeminiError(firstErr);
        // If this model rejects responseSchema / responseMimeType with 400, retry once asking for raw JSON
        if (firstInfo.isInvalidArgument && !firstInfo.isAuthError) {
          console.warn(
            `[PokéVinted /api/analyze] Modèle "${model}" a rejeté responseSchema (400), nouvelle tentative en JSON brut : ${serializeErrorForLog(firstErr)}`
          );
          const retryRemainingMs = TOTAL_ROUTE_BUDGET_MS - (Date.now() - routeStartMs);
          if (retryRemainingMs < 2_500) {
            throw firstErr;
          }
          response = await callModelWithTimeout(
            ai,
            model,
            mimeType,
            imageBase64,
            Math.min(MODEL_REQUEST_TIMEOUT_MS, retryRemainingMs),
            false
          );
        } else {
          throw firstErr;
        }
      }

      const rawText = response.text?.trim();
      if (!rawText) {
        lastErrorStatus = 502;
        lastErrorMessage = `Réponse vide reçue du modèle ${model}.`;
        continue;
      }

      const parsed = parseJsonResponse(rawText);
      if (!parsed) {
        lastErrorStatus = 502;
        lastErrorMessage = `Format JSON inattendu retourné par le modèle ${model}.`;
        continue;
      }

      const cardName =
        typeof parsed.cardName === "string" ? parsed.cardName.trim() : "";
      const series =
        typeof parsed.series === "string" ? parsed.series.trim() : "";
      const block = typeof parsed.block === "string" ? parsed.block.trim() : "";

      if (!cardName || !series || !block) {
        return NextResponse.json(
          {
            error:
              "Carte partiellement reconnue (nom, série ou bloc manquant). Essayez une photo plus nette.",
          },
          { status: 422 }
        );
      }

      return NextResponse.json({
        cardName,
        series,
        block,
        confidence: normalizeConfidence(parsed.confidence),
      });
    } catch (err: unknown) {
      const errorInfo = inspectGeminiError(err);
      const serializedErr = serializeErrorForLog(err);
      lastErrorStatus = errorInfo.status;
      lastErrorMessage = errorInfo.message;

      if (errorInfo.isAuthError) {
        console.error(
          `[PokéVinted /api/analyze] Erreur d'authentification Gemini (${model}) : ${serializedErr}`
        );
        return NextResponse.json(
          { error: `Erreur clé API Gemini (${model}) : ${errorInfo.message}` },
          { status: errorInfo.status }
        );
      }

      if (errorInfo.shouldFallback) {
        if (errorInfo.isNotFound) {
          markModelUnavailable(apiKey, model, MODEL_404_COOLDOWN_MS);
        } else if (errorInfo.isTimeoutOrOverloaded) {
          markModelUnavailable(apiKey, model, MODEL_TRANSIENT_COOLDOWN_MS);
        }
        console.warn(
          `[PokéVinted /api/analyze] Modèle "${model}" en échec (${errorInfo.status}), passage au modèle suivant : ${serializedErr}`
        );
        continue;
      }

      console.error(
        `[PokéVinted /api/analyze] Erreur non récupérable sur "${model}" : ${serializedErr}`
      );
      return NextResponse.json(
        { error: `Erreur Gemini (${model}) : ${errorInfo.message}` },
        { status: errorInfo.status }
      );
    }
  }

  console.error(
    `[PokéVinted /api/analyze] Tous les modèles ont échoué (${candidateModels.join(", ")}). Dernière erreur (${lastModelTried}) : ${lastErrorMessage}`
  );

  return NextResponse.json(
    {
      error: lastModelTried
        ? `Échec sur tous les modèles Gemini (dernier essayé : ${lastModelTried}) — ${lastErrorMessage}`
        : lastErrorMessage,
    },
    { status: lastErrorStatus }
  );
}
