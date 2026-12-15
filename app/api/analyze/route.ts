import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import type {
  AnalyzeApiErrorResponse,
  AnalyzeApiSuccessResponse,
} from "@/lib/types";

export const maxDuration = 60;

const MODEL_TIMEOUT_MS = 15_000;
const TOTAL_ROUTE_BUDGET_MS = 52_000;
const RETRY_DELAYS_MS = [1_500, 3_000] as const;

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const MAX_BASE64_LENGTH = 5_500_000; // ~4 MB decoded

interface ModelCandidate {
  model: string;
  disableThinking: boolean;
}

const DEFAULT_MODEL_CANDIDATES: readonly ModelCandidate[] = [
  { model: "gemini-3.5-flash-lite", disableThinking: false },
  { model: "gemini-3.1-flash-lite", disableThinking: true },
  { model: "gemini-3.6-flash", disableThinking: true },
];

const SYSTEM_PROMPT = `Tu es un expert absolu du Jeu de Cartes à Collectionner Pokémon (JCC / Pokémon TCG) en français et à l'international.
Analyse la photo de la carte Pokémon fournie et renvoie UNIQUEMENT un objet JSON valide contenant exactement ces 6 clés :
{
  "title": "...",
  "bloc_fr": "...",
  "serie_fr": "...",
  "rarete_fr": "...",
  "version_fr": "...",
  "foreign_sentence": "..."
}

RÈGLES STRICTES :

1. "title" :
- Si la carte est en FRANÇAIS : "[Nom exact en haut de la carte] [Numéro en bas] - [Nom de la série en français]"
  Exemple : "Dracaufeu ex 125/197 - Flammes Obsidiennes"
- Si la carte est dans une LANGUE ÉTRANGÈRE (anglais, japonais, allemand, espagnol, italien, coréen, etc.) :
  "[Nom origine] / [Nom FR] [Numéro] - [Série origine] / [Série FR] [CODE_LANGUE]"
  Exemple : "Charizard ex / Dracaufeu ex 125/197 - Obsidian Flames / Flammes Obsidiennes [EN]"

2. "bloc_fr" (liste fermée des 12 valeurs exactes autorisées) :
Wizards | EX | Diamant et Perle | Platine | HeartGold SoulSilver | Noir et Blanc | XY | Soleil et Lune | Épée et Bouclier | Écarlate et Violet | Méga-Évolution | Promo

3. "serie_fr" (liste exhaustive officielle en français par bloc — INTERDICTION d'inventer ou de traduire mot à mot depuis l'anglais ; croise impérativement le numéro total /XXX, le code 3 lettres éventuel, le symbole d'extension et l'année de copyright en bas de la carte) :
- Wizards : Set de Base (/102), Jungle (/64), Fossile (/62), Team Rocket (/82), Gym Heroes (/132), Gym Challenge (/132), Neo Genesis (/111), Neo Discovery (/75), Neo Revelation (/64), Neo Destiny (/105), Legendary Collection (/110), Expedition (/165), Aquapolis (/147), Skyridge (/144).
- EX : Rubis & Saphir (/109), Tempête de Sable (/100), Dragon (/97), Team Magma vs Team Aqua (/95), Légendes Oubliées (/101), Rouge Feu & Vert Feuille (/112), Team Rocket Returns (/109), Deoxys (/107), Émeraude (/106), Forces Cachées (/115), Espèces Delta (/113), Créateurs de Légendes (/92), Fantômes Holon (/110), Gardiens de Cristal (/100), Île des Dragons (/101), Gardiens du Pouvoir (/108).
- Diamant et Perle : Diamant & Perle (/130), Trésors Mystérieux (/123), Merveilles Secrètes (/132), Duels au Sommet (/106), Aube Majestueuse (/100), Éveil des Légendes (/146), Tempête (/100).
- Platine : Platine (/127), Rivaux Émergeants (/111), Vainqueurs Suprêmes (/147), Arceus (/99).
- HeartGold SoulSilver : HeartGold & SoulSilver (/123), Déchaînement (/95), Indomptable (/90), Triomphe (/102), L'Appel des Légendes (/95).
- Noir et Blanc : Noir & Blanc (/114), Pouvoirs Émergents (/98), Nobles Victoires (/101), Destinées Futures (/99), Explorateurs Obscurs (/108), Dragons Exaltés (/124), Coffre des Dragons (/20), Frontières Franchies (/149), Tempête Plasma (/135), Glaciation Plasma (/116), Explosion Plasma (/101), Legendary Treasures (/113).
- XY : Bienvenue à Kalos (/39), XY (/146), Étincelles (/106), Poings Furieux (/111), Vigueur Spectrale (/119), Primo-Choc (/160), Double Danger (/34), Ciel Rugissant (/108), Origines Antiques (/98), Impulsion TURBO (/162), Rupture TURBO (/122), Générations (/83), Impact des Destins (/124), Offensive Vapeur (/114), Évolutions (/108).
- Soleil et Lune : Soleil et Lune (/149), Gardiens Ascendants (/145), Ombres Ardentes (/147), Légendes Brillantes (/73), Invasion Carmin (/111), Ultra-Prisme (/138), Lumière Interdite (/131), Tempête Céleste (/168), Majesté des Dragons (/70), Tonnerre Perdu (/214), Duo de Choc (/181), Détective Pikachu (/18), Alliance Infaillible (/214), Harmonie des Esprits (/236), Destinées Occultes (/68), Éclipse Cosmique (/236).
- Épée et Bouclier : Épée et Bouclier (SSH /202), Clash des Rebelles (RCL /192), Ténèbres Embrasées (DAA /189), La Voie du Maître (CPA /73), Voltage Éclatant (VIV /185), Destinées Radieuses (SHF /72), Styles de Combat (BST /163), Règne de Glace (CRE /198), Évolution Céleste (EVS /203), Célébrations (CEL /25), Poing de Fusion (FST /264), Stars Étincelantes (BRS /172), Astres Radieux (ASR /189), Pokémon GO (PGO /78), Origine Perdue (LOR /196), Tempête Argentée (SIT /195), Zénith Suprême (CRZ /159).
- Écarlate et Violet : Écarlate et Violet (SVI /198), Évolutions à Paldea (PAL /193), Flammes Obsidiennes (OBF /197), 151 (MEW /165), Faille Paradoxe (PAR /182), Destinées de Paldea (PAF /091), Forces Temporelles (TEF /162), Mascarade Crépusculaire (TWM /167), Fable Nébuleuse (SFA /064), Couronne Stellaire (SCR /142), Étincelles Déferlantes (SSP /191), Évolutions Prismatiques (PRE /131), Aventures Ensemble (/159), Rivalités Destinées (/182), Flamme Blanche (/086), Foudre Noire (/086).
- Méga-Évolution : Méga-Évolution (/132), Flammes Fantasmagoriques (/094).
- Promo : Promo Black Star (Wizards, Nintendo, DP, HGSS, BW, XY, SM, SWSH, SVP).

4. "rarete_fr" :
Description courte en français de la rareté / finition pour s'insérer dans "Carte Pokémon [rarete_fr] à l'unité" (ex: "commune", "peu commune", "rare", "holographique", "reverse", "ultra rare ex", "full art", "Illustration Rare", "secrète", "V", "VMAX", "VSTAR", "GX", "EX").

5. "version_fr" :
Langue de la carte en français au féminin pour s'insérer dans "en version [version_fr] authentique" (ex: "française", "anglaise", "japonaise", "allemande", "espagnole", "italienne", "coréenne").

6. "foreign_sentence" :
- Si la carte est en FRANÇAIS : renvoie une chaîne vide "".
- Si la carte est ÉTRANGÈRE : renvoie une courte phrase claire en français (ex: "Attention : cette carte est en version anglaise (EN)." ou "Attention : cette carte est en version japonaise (JP).").

Si plusieurs cartes sont visibles, analyse uniquement la carte principale au premier plan / au centre.`;

interface AnalyzeRequestBody {
  imageBase64?: unknown;
  mimeType?: unknown;
}

interface ParsedError {
  status: number;
  message: string;
  isAuthError: boolean;
  isRetryable429Or503: boolean;
}

function serializeErrorForLog(err: unknown): string {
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

function inspectError(err: unknown): ParsedError {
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

  let message = rawMessage.trim();
  const jsonStart = message.indexOf("{");
  if (jsonStart >= 0) {
    try {
      const parsed = JSON.parse(message.slice(jsonStart)) as {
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
          message = `${statusTag}${parsed.error.message.trim()}`;
        }
      } else if (typeof parsed?.message === "string" && parsed.message.trim()) {
        message = parsed.message.trim();
      }
    } catch {
      // Keep rawMessage
    }
  }

  const lowered = `${errorName} ${message} ${rawMessage}`.toLowerCase();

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
      message,
      isAuthError: true,
      isRetryable429Or503: false,
    };
  }

  const is429 =
    status === 429 ||
    lowered.includes("429") ||
    lowered.includes("resource_exhausted") ||
    lowered.includes("quota") ||
    lowered.includes("rate limit") ||
    lowered.includes("too many requests");

  const is503 =
    status === 503 ||
    lowered.includes("503") ||
    lowered.includes("unavailable") ||
    lowered.includes("high demand") ||
    lowered.includes("overloaded");

  if (is429 && status === 500) status = 429;
  if (is503 && status === 500) status = 503;

  return {
    status,
    message,
    isAuthError: false,
    isRetryable429Or503: is429 || is503,
  };
}

function parseJsonResponse(
  rawText: string
): Partial<AnalyzeApiSuccessResponse> | null {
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function getModelCandidates(): ModelCandidate[] {
  const envModel = process.env.GEMINI_MODEL?.trim().replace(/^models\//i, "");
  if (!envModel) {
    return [...DEFAULT_MODEL_CANDIDATES];
  }

  const seen = new Set<string>([envModel.toLowerCase()]);
  const list: ModelCandidate[] = [
    {
      model: envModel,
      disableThinking: envModel.toLowerCase() !== "gemini-3.5-flash-lite",
    },
  ];

  for (const candidate of DEFAULT_MODEL_CANDIDATES) {
    if (!seen.has(candidate.model.toLowerCase())) {
      seen.add(candidate.model.toLowerCase());
      list.push(candidate);
    }
  }

  return list;
}

async function callModel(
  ai: GoogleGenAI,
  candidate: ModelCandidate,
  mimeType: string,
  imageBase64: string,
  timeoutMs: number
) {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(
      new Error(
        `Délai d'attente dépassé (${Math.round(timeoutMs / 1000)}s) sur ${candidate.model}.`
      )
    );
  }, timeoutMs);

  try {
    return await ai.models.generateContent({
      model: candidate.model,
      contents: [
        {
          inlineData: {
            mimeType,
            data: imageBase64,
          },
        },
        {
          text: "Analyse cette carte Pokémon et renvoie uniquement l'objet JSON demandé.",
        },
      ],
      config: {
        abortSignal: controller.signal,
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.1,
        responseMimeType: "application/json",
        ...(candidate.disableThinking
          ? { thinkingConfig: { thinkingBudget: 0 } }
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
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: MODEL_TIMEOUT_MS,
      retryOptions: {
        attempts: 1,
      },
    },
  });

  const candidates = getModelCandidates();
  let lastErrorMessage =
    "Aucun modèle Gemini disponible n'a pu analyser la carte.";
  let lastErrorStatus = 500;
  let lastModelTried = "";

  for (const candidate of candidates) {
    lastModelTried = candidate.model;

    for (let retryIndex = 0; retryIndex <= RETRY_DELAYS_MS.length; retryIndex += 1) {
      const remainingMs = TOTAL_ROUTE_BUDGET_MS - (Date.now() - routeStartMs);
      if (remainingMs < 2_500) {
        break;
      }

      const attemptTimeoutMs = Math.min(MODEL_TIMEOUT_MS, remainingMs);

      try {
        const response = await callModel(
          ai,
          candidate,
          mimeType,
          imageBase64,
          attemptTimeoutMs
        );

        const rawText = response.text?.trim();
        if (!rawText) {
          lastErrorStatus = 502;
          lastErrorMessage = `Réponse vide reçue du modèle ${candidate.model}.`;
          break;
        }

        const parsed = parseJsonResponse(rawText);
        if (!parsed) {
          lastErrorStatus = 502;
          lastErrorMessage = `Format JSON inattendu retourné par le modèle ${candidate.model}.`;
          break;
        }

        const title =
          typeof parsed.title === "string" ? parsed.title.trim() : "";
        const bloc_fr =
          typeof parsed.bloc_fr === "string" ? parsed.bloc_fr.trim() : "";
        const serie_fr =
          typeof parsed.serie_fr === "string" ? parsed.serie_fr.trim() : "";
        const rarete_fr =
          typeof parsed.rarete_fr === "string" ? parsed.rarete_fr.trim() : "";
        const version_fr =
          typeof parsed.version_fr === "string" ? parsed.version_fr.trim() : "";
        const foreign_sentence =
          typeof parsed.foreign_sentence === "string"
            ? parsed.foreign_sentence.trim()
            : "";

        if (!title || !bloc_fr || !serie_fr) {
          return NextResponse.json(
            {
              error:
                "Carte partiellement reconnue (titre, bloc ou série manquant). Essayez une photo plus nette.",
            },
            { status: 422 }
          );
        }

        return NextResponse.json({
          title,
          bloc_fr,
          serie_fr,
          rarete_fr: rarete_fr || "officielle",
          version_fr: version_fr || "française",
          foreign_sentence,
        });
      } catch (err: unknown) {
        const info = inspectError(err);
        const serializedErr = serializeErrorForLog(err);
        lastErrorStatus = info.status;
        lastErrorMessage = info.message;

        if (info.isAuthError) {
          console.error(
            `[PokéVinted /api/analyze] Erreur d'authentification Gemini (${candidate.model}) : ${serializedErr}`
          );
          return NextResponse.json(
            {
              error: `Erreur clé API Gemini (${candidate.model}) : ${info.message}`,
            },
            { status: info.status }
          );
        }

        const retryDelayMs = RETRY_DELAYS_MS[retryIndex];
        const remainingAfterErrMs =
          TOTAL_ROUTE_BUDGET_MS - (Date.now() - routeStartMs);

        if (
          info.isRetryable429Or503 &&
          retryDelayMs !== undefined &&
          remainingAfterErrMs > retryDelayMs + 3_000
        ) {
          console.warn(
            `[PokéVinted /api/analyze] Modèle "${candidate.model}" en ${info.status}, nouvelle tentative dans ${retryDelayMs}ms (${retryIndex + 1}/${RETRY_DELAYS_MS.length}) : ${serializedErr}`
          );
          await sleep(retryDelayMs);
          continue;
        }

        console.warn(
          `[PokéVinted /api/analyze] Modèle "${candidate.model}" en échec (${info.status}), passage au modèle suivant : ${serializedErr}`
        );
        break;
      }
    }
  }

  console.error(
    `[PokéVinted /api/analyze] Tous les modèles ont échoué. Dernière erreur (${lastModelTried}) : ${lastErrorMessage}`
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
