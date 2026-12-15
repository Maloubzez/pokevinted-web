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
import {
  OFFICIAL_POKEMON_BLOCKS_LIST,
  OFFICIAL_POKEMON_SERIES,
  validateAndCorrectOfficialSet,
} from "@/lib/pokemon-sets";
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
Tu ne dois JAMAIS inventer une série : tu dois d'abord analyser le bas de la carte dans "observedDetails" (dénominateur exact du numéro, symbole d'extension et année de copyright), puis choisir la série et le bloc exacts UNIQUEMENT parmi les valeurs autorisées de l'enum.

Règles strictes (dans l'ordre exact des champs JSON) :
1. observedDetails : AVANT de choisir la série ou le bloc, transcris factuellement ce que tu vois en bas de la carte :
   - Le dénominateur EXACT du numéro (ex: "/102", "/160", "/198", "/90", "/197", "/165", ou préfixe promo "SWSH039", "SVP044")
   - La forme exacte du symbole d'extension en bas de la carte (ou le code 3 lettres en bas à gauche ex: OBF, MEW, SVI, PAL, PAR, SSP, PRE, EVS, LOR, SIT, CRZ)
   - L'année de copyright exacte tout en bas (ex: "©1999 Wizards", "©2010 Pokémon", "©2015 Pokémon", "©2023 Pokémon")
2. language : Code langue ISO en MAJUSCULES d'après le texte imprimé sur la carte : "FR" (français), "EN" (anglais), "JP" (japonais), "DE" (allemand), "ES" (espagnol), "IT" (italien), "KO" (coréen), "ZH" (chinois), etc.
3. cardName : Nom officiel EN FRANÇAIS de la carte (incluant sa mécanique/variante si présente : ex, EX, GX, V, VMAX, VSTAR, Niv.X, Turbo, Prime, Radieux, Escouade, M / Méga, etc.). Exemple : "Dracaufeu ex", "Pikachu VMAX", "Noctali ex". Ne mets PAS le numéro de carte ni les PV dans ce champ.
4. originalCardName : Si language n'est PAS "FR", indique le nom exact imprimé sur la carte dans sa langue d'origine (ex: "Charizard ex" pour EN, "リザードンex" pour JP). Si "FR", renvoie "".
5. cardNumber : Numéro EXACT inscrit en bas de la carte tel qu'imprimé (ex: "125/197", "40/90", "12/160", "SWSH039", "TG05/TG30"). Renvoie "" uniquement si totalement illisible ou absent.
6. series : Sélectionne la série officielle française EXACTE dans l'enum autorisé, strictement cohérente avec le dénominateur /XXX, le symbole d'extension et l'année de copyright relevés dans observedDetails (ex: /102 + ©1999 = "Set de Base", /160 + ©2015 = "Primo-Choc", /90 + ©2010 = "Indomptable", /197 + OBF = "Flammes Obsidiennes", /198 + SVI = "Écarlate et Violet").
7. originalSeries : Si language n'est PAS "FR", indique le nom officiel de cette série dans la langue d'origine (ex: "Obsidian Flames" pour EN). Si "FR", renvoie "".
8. block : Sélectionne le bloc officiel français EXACT parmi les 12 valeurs de l'enum :
   "Wizards", "EX", "Diamant et Perle", "Platine", "HeartGold SoulSilver", "Noir et Blanc", "XY", "Soleil et Lune", "Épée et Bouclier", "Écarlate et Violet", "Méga-Évolution", "Promo".
9. confidence : "high" si le dénominateur, le symbole/code et la série sont clairement lus, "medium" si un élément est légèrement flou, "low" si la photo est trop floue pour confirmer le bas de la carte.

Si plusieurs cartes sont visibles, analyse la carte principale au premier plan / au centre.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    observedDetails: {
      type: Type.STRING,
      description:
        "Observation factuelle du bas de la carte AVANT de choisir la série : dénominateur exact /XXX (ex: /102, /160, /198), forme du symbole d'extension ou code 3 lettres, et année de copyright exacte.",
    },
    language: {
      type: Type.STRING,
      description:
        "Code langue ISO en majuscules de la carte (ex: FR, EN, JP, DE, ES, IT).",
    },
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
        "Numéro exact inscrit en bas de la carte (ex: 125/197, 40/90, 12/160, SWSH039, TG05/TG30).",
    },
    series: {
      type: Type.STRING,
      enum: OFFICIAL_POKEMON_SERIES,
      description:
        "Série officielle française EXACTE choisie dans l'enum, cohérente avec le dénominateur /XXX, le symbole d'extension et l'année de copyright.",
    },
    originalSeries: {
      type: Type.STRING,
      description:
        "Nom officiel de la série dans la langue d'origine si la carte n'est pas française (ex: Obsidian Flames), sinon chaîne vide.",
    },
    block: {
      type: Type.STRING,
      enum: OFFICIAL_POKEMON_BLOCKS_LIST,
      description:
        "Bloc officiel français EXACT parmi les 12 blocs autorisés dans l'enum.",
    },
    confidence: {
      type: Type.STRING,
      enum: ["high", "medium", "low"],
      description: "Niveau de confiance de l'identification.",
    },
  },
  required: [
    "observedDetails",
    "language",
    "cardName",
    "originalCardName",
    "cardNumber",
    "series",
    "originalSeries",
    "block",
    "confidence",
  ],
};

const STRUCTURED_USER_PROMPT =
  "Observe d'abord le bas de la carte (symbole d'extension, code 3 lettres éventuel, année de copyright exacte et numéro /XXX) dans observedDetails, puis identifie précisément cette carte Pokémon au format JSON demandé.";

const RAW_JSON_USER_PROMPT =
  'Observe d\'abord le bas de la carte dans observedDetails puis réponds UNIQUEMENT par un objet JSON brut valide (sans balises Markdown, sans texte avant ni après) au format exact : {"observedDetails": "symbole ..., code ..., ©..., .../...", "language": "FR", "cardName": "...", "originalCardName": "", "cardNumber": "125/197", "series": "...", "originalSeries": "", "block": "...", "confidence": "high" | "medium" | "low"}.';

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

type ParsedGeminiCard = Partial<AnalyzeApiSuccessResponse> & {
  observedDetails?: unknown;
};

function parseJsonResponse(rawText: string): ParsedGeminiCard | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as ParsedGeminiCard;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as ParsedGeminiCard;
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
        temperature: 0,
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

      const observedDetails =
        typeof parsed.observedDetails === "string"
          ? parsed.observedDetails.trim()
          : "";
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
      const rawSeries =
        typeof parsed.series === "string" ? parsed.series.trim() : "";
      const originalSeries =
        isForeign && typeof parsed.originalSeries === "string"
          ? parsed.originalSeries.trim()
          : "";
      const rawBlock =
        typeof parsed.block === "string" ? parsed.block.trim() : "";

      const validatedSet = validateAndCorrectOfficialSet(
        rawSeries,
        rawBlock,
        cardNumber,
        observedDetails
      );

      if (validatedSet.wasCorrected && validatedSet.correctionReason) {
        console.info(
          `[PokéVinted /api/analyze] Validation dictionnaire (${model}) : ${validatedSet.correctionReason} | observedDetails="${observedDetails}"`
        );
      }

      const series = validatedSet.series;
      const block = validatedSet.block;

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
