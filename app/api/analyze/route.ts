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

const SYSTEM_PROMPT = `Tu es un expert absolu du Jeu de Cartes à Collectionner Pokémon (JCC / TCG Pokémon) en français et à l'international.
Analyse attentivement la photo fournie (langue imprimée, nom en haut, numéro exact en bas de la carte, illustration, symbole d'extension, code d'extension en bas à gauche ex: SV03 / SWSH07 / EV04, année de copyright et style de bordure/gabarit) afin d'identifier la carte avec une précision maximale.

Règles strictes :
1. language : Code langue ISO en MAJUSCULES de la carte photographiée d'après le texte imprimé sur la carte : "FR" (français), "EN" (anglais), "JP" (japonais), "DE" (allemand), "ES" (espagnol), "IT" (italien), "KO" (coréen), "ZH" (chinois), etc.
2. cardName : Nom officiel EN FRANÇAIS de la carte (incluant sa mécanique/variante si présente : ex, EX, GX, V, VMAX, VSTAR, Niv.X, Turbo, Prime, Radieux, Escouade, M / Méga, etc.). Exemple : "Dracaufeu ex", "Pikachu VMAX", "Noctali ex". Ne mets PAS le numéro de carte ni les PV dans ce champ.
3. originalCardName : Si language n'est PAS "FR", indique le nom exact imprimé sur la carte dans sa langue d'origine (ex: "Charizard ex" pour une carte EN, "リザードンex" pour une carte JP). Si la carte est en français ("FR"), renvoie une chaîne vide "".
4. cardNumber : Numéro EXACT inscrit en bas de la carte tel qu'imprimé (ex: "125/197", "40/90", "SWSH039", "TG05/TG30", "025/165", "GG10/GG70"). Regarde très attentivement le coin inférieur gauche (blocs récents) ou inférieur droit (anciens blocs). Renvoie "" uniquement si totalement illisible ou absent.
5. series : Nom officiel EN FRANÇAIS de l'extension / série Pokémon (ex: "Flammes Obsidiennes", "Coffre des Dragons", "Évolutions Célestes", "151", "Origine Perdue", "Tempête Argentée", "Zénith Suprême", "Faille Paradoxe", "Étincelles Déferlantes", "Évolutions Prismatiques", "Set de Base"). Ne préfixe PAS avec le nom du bloc.
6. originalSeries : Si language n'est PAS "FR", indique le nom officiel de cette série dans la langue d'origine de la carte (ex: "Obsidian Flames" pour EN, "黒炎の支配者" pour JP). Si la carte est en français ("FR"), renvoie une chaîne vide "".
7. block : Nom officiel EN FRANÇAIS du bloc (ère) Pokémon auquel appartient cette série. Utilise les dénominations françaises usuelles :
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
8. confidence : "high" si tous les éléments (y compris le numéro) sont clairement identifiés, "medium" si un élément est légèrement flou ou déduit, "low" si la carte est très difficile à lire.

Si plusieurs cartes sont visibles, analyse la carte principale au premier plan / au centre.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    cardName: {
      type: Type.STRING,
      description:
        "Nom officiel en français de la carte Pokémon avec sa variante (ex: Dracaufeu ex, Pikachu VMAX).",
    },
    originalCardName: {
      type: Type.STRING,
      description:
        "Nom exact inscrit sur la carte dans sa langue d'origine si la carte n'est pas française (ex: Charizard ex), sinon chaîne vide.",
    },
    cardNumber: {
      type: Type.STRING,
      description:
        "Numéro exact inscrit en bas de la carte (ex: 125/197, 40/90, SWSH039, TG05/TG30).",
    },
    series: {
      type: Type.STRING,
      description:
        "Nom officiel en français de la série ou extension Pokémon (ex: Flammes Obsidiennes, Coffre des Dragons, 151).",
    },
    originalSeries: {
      type: Type.STRING,
      description:
        "Nom officiel de la série dans la langue d'origine si la carte n'est pas française (ex: Obsidian Flames), sinon chaîne vide.",
    },
    block: {
      type: Type.STRING,
      description:
        "Nom officiel en français du bloc Pokémon (ex: Écarlate et Violet, Épée et Bouclier, Noir & Blanc, Diamant et Perle).",
    },
    language: {
      type: Type.STRING,
      description:
        "Code langue ISO en majuscules de la carte (ex: FR, EN, JP, DE, ES, IT).",
    },
    confidence: {
      type: Type.STRING,
      enum: ["high", "medium", "low"],
      description: "Niveau de confiance de l'identification.",
    },
  },
  required: [
    "cardName",
    "originalCardName",
    "cardNumber",
    "series",
    "originalSeries",
    "block",
    "language",
    "confidence",
  ],
};

const STRUCTURED_USER_PROMPT =
  "Identifie cette carte Pokémon (langue, nom français, nom d'origine si étrangère, numéro exact en bas de la carte, série française, série d'origine si étrangère et bloc français) au format JSON demandé.";

const RAW_JSON_USER_PROMPT =
  'Identifie cette carte Pokémon et réponds UNIQUEMENT par un objet JSON brut valide (sans balises Markdown, sans texte avant ni après) au format exact : {"cardName": "...", "originalCardName": "", "cardNumber": "125/197", "series": "...", "originalSeries": "", "block": "...", "language": "FR", "confidence": "high" | "medium" | "low"}.';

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

      const language =
        typeof parsed.language === "string" && parsed.language.trim()
          ? parsed.language.trim().toUpperCase()
          : "FR";
      const isForeign = language !== "FR";

      const cardName =
        typeof parsed.cardName === "string" ? parsed.cardName.trim() : "";
      const originalCardName =
        isForeign && typeof parsed.originalCardName === "string"
          ? parsed.originalCardName.trim()
          : "";
      const cardNumber =
        typeof parsed.cardNumber === "string" ? parsed.cardNumber.trim() : "";
      const series =
        typeof parsed.series === "string" ? parsed.series.trim() : "";
      const originalSeries =
        isForeign && typeof parsed.originalSeries === "string"
          ? parsed.originalSeries.trim()
          : "";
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
        originalCardName,
        cardNumber,
        series,
        originalSeries,
        block,
        language,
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
