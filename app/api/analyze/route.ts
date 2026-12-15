import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";
import {
  buildCandidateModelList,
  getUnavailableModels,
  inspectGeminiError,
  markModelUnavailable,
  MODEL_404_COOLDOWN_MS,
  RETRY_503_MODELS,
  serializeErrorForLog,
} from "@/lib/gemini-models";
import {
  OFFICIAL_POKEMON_BLOCKS_LIST,
  OFFICIAL_POKEMON_SERIES,
  SERIES_CATALOG,
  validateAndCorrectOfficialSet,
} from "@/lib/pokemon-sets";
import type {
  AnalysisConfidence,
  AnalyzeApiErrorResponse,
  AnalyzeApiSuccessResponse,
} from "@/lib/types";

export const maxDuration = 60;

const MODEL_REQUEST_TIMEOUT_MS = 15_000;
const RETRY_503_DELAY_MS = 2_500;
const TOTAL_ROUTE_BUDGET_MS = 52_000;

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const MAX_BASE64_LENGTH = 5_500_000; // ~4 MB decoded

// Guarantee SERIES_CATALOG is loaded & synchronized with the strict enum schema
const CATALOG_SIZE = SERIES_CATALOG.length;

const SYSTEM_PROMPT = `Tu es un expert absolu du Jeu de Cartes à Collectionner Pokémon (JCC / TCG Pokémon) en français et à l'international (catalogue officiel de ${CATALOG_SIZE} séries).
Tu ne dois JAMAIS deviner une série au hasard : tu dois OBLIGATOIREMENT lire et transcrire littéralement le bas de la carte AVANT de choisir la série et le bloc dans les enums stricts.

Ordre obligatoire des champs JSON :
1. rawBottomText : Transcris MOT POUR MOT tout ce qui est imprimé tout en bas de la carte (code 3 lettres éventuel ex: "OBF FR", "SIT", "PRE FR", "JTG FR", "DRI FR", numéro complet "XX/YYY" ex: "125/197" ou secrète "215/197", et année de copyright exacte ex: "©2023 Pokémon", "©2015 Pokémon", "©2010 Pokémon", "©1999 Wizards").
2. setSymbolDescription : Décris brièvement le petit logo d'extension visible en bas à droite ou en bas à gauche (ex: "étoile à 4 branches", "flamme", "feuille", "symbole Oméga", "sabot", ou "aucun logo car code 3 lettres en bas à gauche").
3. cardNumber : Numéro EXACT tel qu'imprimé en bas de la carte (ex: "125/197", "215/197", "40/90", "12/160", "SWSH039", "TG05/TG30"). Renvoie "" uniquement si totalement illisible.
4. language : Code langue ISO en MAJUSCULES d'après le texte imprimé sur la carte : "FR", "EN", "JP", "DE", "ES", "IT", "KO", "ZH", etc.
5. cardName : Nom officiel EN FRANÇAIS de la carte (avec sa variante : ex, EX, GX, V, VMAX, VSTAR, Niv.X, Turbo, Prime, Radieux, Escouade, M / Méga…). Sans numéro ni PV.
6. originalCardName : Si language n'est PAS "FR", nom exact imprimé sur la carte dans sa langue d'origine (ex: "Charizard ex" pour EN). Si "FR", renvoie "".
7. series : Choisis la série officielle française EXACTE dans l'enum, STRICTEMENT cohérente avec le code 3 lettres, le dénominateur /YYY (ex: /197 = Flammes Obsidiennes, /195 = Tempête Argentée, /160 = Primo-Choc, /90 = Indomptable, /102 = Set de Base), le logo décrit dans setSymbolDescription et l'année de copyright dans rawBottomText.
8. originalSeries : Si language n'est PAS "FR", nom officiel de la série dans la langue d'origine (ex: "Obsidian Flames"). Si "FR", renvoie "".
9. block : Choisis le bloc officiel français EXACT parmi les 12 valeurs de l'enum :
   "Wizards", "EX", "Diamant et Perle", "Platine", "HeartGold SoulSilver", "Noir et Blanc", "XY", "Soleil et Lune", "Épée et Bouclier", "Écarlate et Violet", "Méga-Évolution", "Promo".
10. confidence : "high" si le bas de carte (code/symbole, numéro et copyright) est net et cohérent, "medium" si légèrement flou, "low" si difficile à lire.

Si plusieurs cartes sont visibles, analyse uniquement la carte principale au premier plan / au centre.`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    rawBottomText: {
      type: Type.STRING,
      description:
        "Transcription exacte de tout ce qui est écrit tout en bas de la carte : code 3 lettres éventuel (OBF, SIT, PRE...), numéro complet XX/YYY et année de copyright ©20XX.",
    },
    setSymbolDescription: {
      type: Type.STRING,
      description:
        "Description courte du petit logo d'extension en bas à droite ou à gauche (ex: 'étoile à 4 branches', 'flamme', 'feuille', 'aucun logo car code 3 lettres en bas à gauche').",
    },
    cardNumber: {
      type: Type.STRING,
      description:
        "Numéro exact inscrit en bas de la carte (ex: 125/197, 215/197, 40/90, 12/160, SWSH039, TG05/TG30).",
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
    series: {
      type: Type.STRING,
      enum: OFFICIAL_POKEMON_SERIES,
      description:
        "Série officielle française EXACTE choisie dans l'enum, cohérente avec rawBottomText, setSymbolDescription et cardNumber.",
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
    "rawBottomText",
    "setSymbolDescription",
    "cardNumber",
    "language",
    "cardName",
    "originalCardName",
    "series",
    "originalSeries",
    "block",
    "confidence",
  ],
};

const STRUCTURED_USER_PROMPT =
  "Transcris d'abord exactement tout le texte du bas de la carte dans rawBottomText, décris le symbole d'extension dans setSymbolDescription, lis le cardNumber exact, puis sélectionne la série et le bloc officiels dans les enums du JSON demandé.";

const RAW_JSON_USER_PROMPT =
  'Transcris d\'abord le bas de la carte puis réponds UNIQUEMENT par un objet JSON brut valide (sans balises Markdown, sans texte avant ni après) au format exact : {"rawBottomText": "...", "setSymbolDescription": "...", "cardNumber": "125/197", "language": "FR", "cardName": "...", "originalCardName": "", "series": "...", "originalSeries": "", "block": "...", "confidence": "high" | "medium" | "low"}.';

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
  rawBottomText?: unknown;
  setSymbolDescription?: unknown;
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

  // Disable slow SDK internal retries (attempts: 1 = maxRetries: 0) and enforce 15s timeout
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: MODEL_REQUEST_TIMEOUT_MS,
      retryOptions: {
        attempts: 1,
      },
    },
  });

  const unavailableModels = getUnavailableModels(apiKey);
  const activeCandidates = buildCandidateModelList(
    process.env.GEMINI_MODEL,
    unavailableModels
  );
  const candidateModels =
    activeCandidates.length > 0
      ? activeCandidates
      : buildCandidateModelList(process.env.GEMINI_MODEL);

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      setTimeout(resolve, ms);
    });

  type PassOutcome =
    | {
        done: true;
        response: NextResponse<AnalyzeApiSuccessResponse | AnalyzeApiErrorResponse>;
      }
    | {
        done: false;
        lastErrorMessage: string;
        lastErrorStatus: number;
        lastModelTried: string;
        allFailedDueTo503: boolean;
      };

  const runModelPass = async (
    modelsToTry: readonly string[],
    passLabel: string
  ): Promise<PassOutcome> => {
    let lastErrorMessage =
      "Aucun modèle Gemini disponible n'a pu analyser la carte.";
    let lastErrorStatus = 500;
    let lastModelTried = "";
    let attemptedCount = 0;
    let overloaded503Count = 0;

    for (const model of modelsToTry) {
      const remainingBudgetMs = TOTAL_ROUTE_BUDGET_MS - (Date.now() - routeStartMs);
      if (remainingBudgetMs < 2_500) {
        break;
      }

      const attemptTimeoutMs = Math.min(MODEL_REQUEST_TIMEOUT_MS, remainingBudgetMs);
      lastModelTried = model;
      attemptedCount += 1;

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
              `[PokéVinted /api/analyze] (${passLabel}) Modèle "${model}" a rejeté responseSchema (400), nouvelle tentative en JSON brut : ${serializeErrorForLog(firstErr)}`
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

        const rawBottomText =
          typeof parsed.rawBottomText === "string"
            ? parsed.rawBottomText.trim()
            : "";
        const setSymbolDescription =
          typeof parsed.setSymbolDescription === "string"
            ? parsed.setSymbolDescription.trim()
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
          rawBottomText
        );

        if (validatedSet.wasCorrected && validatedSet.correctionReason) {
          console.info(
            `[PokéVinted /api/analyze] Validation SERIES_CATALOG (${model}) : ${validatedSet.correctionReason} | rawBottomText="${rawBottomText}" | setSymbol="${setSymbolDescription}"`
          );
        }

        const series = validatedSet.series;
        const block = validatedSet.block;

        if (!cardName || !series || !block) {
          return {
            done: true,
            response: NextResponse.json(
              {
                error:
                  "Carte partiellement reconnue (nom, série ou bloc manquant). Essayez une photo plus nette.",
              },
              { status: 422 }
            ),
          };
        }

        return {
          done: true,
          response: NextResponse.json({
            cardName,
            originalCardName,
            cardNumber,
            series,
            originalSeries,
            block,
            language,
            confidence: normalizeConfidence(parsed.confidence),
          }),
        };
      } catch (err: unknown) {
        const errorInfo = inspectGeminiError(err);
        const serializedErr = serializeErrorForLog(err);
        lastErrorStatus = errorInfo.status;
        lastErrorMessage = errorInfo.message;

        if (errorInfo.isOverloaded503) {
          overloaded503Count += 1;
        }

        if (errorInfo.isAuthError) {
          console.error(
            `[PokéVinted /api/analyze] (${passLabel}) Erreur d'authentification Gemini (${model}) : ${serializedErr}`
          );
          return {
            done: true,
            response: NextResponse.json(
              { error: `Erreur clé API Gemini (${model}) : ${errorInfo.message}` },
              { status: errorInfo.status }
            ),
          };
        }

        if (errorInfo.shouldFallback) {
          if (errorInfo.isNotFound) {
            markModelUnavailable(apiKey, model, MODEL_404_COOLDOWN_MS);
          }
          console.warn(
            `[PokéVinted /api/analyze] (${passLabel}) Modèle "${model}" en échec (${errorInfo.status}), passage au modèle suivant : ${serializedErr}`
          );
          continue;
        }

        console.error(
          `[PokéVinted /api/analyze] (${passLabel}) Erreur non récupérable sur "${model}" : ${serializedErr}`
        );
        return {
          done: true,
          response: NextResponse.json(
            { error: `Erreur Gemini (${model}) : ${errorInfo.message}` },
            { status: errorInfo.status }
          ),
        };
      }
    }

    return {
      done: false,
      lastErrorMessage,
      lastErrorStatus,
      lastModelTried,
      allFailedDueTo503: attemptedCount > 0 && overloaded503Count === attemptedCount,
    };
  };

  // Pass 1: try candidate models in exact priority order
  const pass1 = await runModelPass(candidateModels, "passe 1");
  if (pass1.done) {
    return pass1.response;
  }

  let finalFailure = pass1;

  // Pass 2: if all models failed solely due to a temporary 503 overload spike, wait 2.5s and retry 3.5-flash-lite then 3.1-flash-lite once
  if (pass1.allFailedDueTo503) {
    const remainingBeforeRetryMs = TOTAL_ROUTE_BUDGET_MS - (Date.now() - routeStartMs);
    if (remainingBeforeRetryMs > RETRY_503_DELAY_MS + 3_000) {
      console.warn(
        `[PokéVinted /api/analyze] Pic temporaire 503 sur tous les modèles (${candidateModels.join(", ")}). Pause de ${RETRY_503_DELAY_MS}ms puis 2e passe sur ${RETRY_503_MODELS.join(" -> ")}.`
      );
      await sleep(RETRY_503_DELAY_MS);
      const pass2 = await runModelPass(RETRY_503_MODELS, "passe 2 (reprise 503)");
      if (pass2.done) {
        return pass2.response;
      }
      finalFailure = pass2;
    }
  }

  console.error(
    `[PokéVinted /api/analyze] Tous les modèles ont échoué (${candidateModels.join(", ")}). Dernière erreur (${finalFailure.lastModelTried}) : ${finalFailure.lastErrorMessage}`
  );

  return NextResponse.json(
    {
      error: finalFailure.lastModelTried
        ? `Échec sur tous les modèles Gemini (dernier essayé : ${finalFailure.lastModelTried}) — ${finalFailure.lastErrorMessage}`
        : finalFailure.lastErrorMessage,
    },
    { status: finalFailure.lastErrorStatus }
  );
}
