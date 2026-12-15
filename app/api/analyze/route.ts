import { readFileSync } from "node:fs";
import path from "node:path";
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

interface SetCodeEntry {
  serie_fr: string;
  bloc_fr: string;
}

/**
 * Table officielle des codes d'extensions (Soleil & Lune, Épée & Bouclier, Écarlate & Violet, Méga-Évolution)
 * alignée sur les 9 captures officielles (public/reference-sets.jpg).
 */
const SET_CODE_MAP: Record<string, SetCodeEntry> = {
  // === SOLEIL ET LUNE ===
  SUM: { serie_fr: "Soleil et Lune", bloc_fr: "Soleil et Lune" },
  GRI: { serie_fr: "Gardiens Ascendants", bloc_fr: "Soleil et Lune" },
  BUS: { serie_fr: "Ombres Ardentes", bloc_fr: "Soleil et Lune" },
  SLG: { serie_fr: "Légendes Brillantes", bloc_fr: "Soleil et Lune" },
  CIN: { serie_fr: "Invasion Carmin", bloc_fr: "Soleil et Lune" },
  UPR: { serie_fr: "Ultra-Prisme", bloc_fr: "Soleil et Lune" },
  FLI: { serie_fr: "Lumière Interdite", bloc_fr: "Soleil et Lune" },
  CES: { serie_fr: "Tempête Céleste", bloc_fr: "Soleil et Lune" },
  DRM: { serie_fr: "Majesté des Dragons", bloc_fr: "Soleil et Lune" },
  LOT: { serie_fr: "Tonnerre Perdu", bloc_fr: "Soleil et Lune" },
  TEU: { serie_fr: "Duo de Choc", bloc_fr: "Soleil et Lune" },
  DET: { serie_fr: "Détective Pikachu", bloc_fr: "Soleil et Lune" },
  UNB: { serie_fr: "Alliance Infaillible", bloc_fr: "Soleil et Lune" },
  UNM: { serie_fr: "Harmonie des Esprits", bloc_fr: "Soleil et Lune" },
  HIF: { serie_fr: "Destinées Occultes", bloc_fr: "Soleil et Lune" },
  CEC: { serie_fr: "Éclipse Cosmique", bloc_fr: "Soleil et Lune" },
  SMP: { serie_fr: "Promos Soleil et Lune", bloc_fr: "Promo" },

  // === ÉPÉE ET BOUCLIER ===
  SSH: { serie_fr: "Épée et Bouclier", bloc_fr: "Épée et Bouclier" },
  RCL: { serie_fr: "Clash des Rebelles", bloc_fr: "Épée et Bouclier" },
  DAA: { serie_fr: "Ténèbres Embrasées", bloc_fr: "Épée et Bouclier" },
  CPA: { serie_fr: "La Voie du Maître", bloc_fr: "Épée et Bouclier" },
  VIV: { serie_fr: "Voltage Éclatant", bloc_fr: "Épée et Bouclier" },
  SHF: { serie_fr: "Destinées Radieuses", bloc_fr: "Épée et Bouclier" },
  BST: { serie_fr: "Styles de Combat", bloc_fr: "Épée et Bouclier" },
  CRE: { serie_fr: "Règne de Glace", bloc_fr: "Épée et Bouclier" },
  EVS: { serie_fr: "Évolution Céleste", bloc_fr: "Épée et Bouclier" },
  CEL: { serie_fr: "Célébrations", bloc_fr: "Épée et Bouclier" },
  FST: { serie_fr: "Poing de Fusion", bloc_fr: "Épée et Bouclier" },
  BRS: { serie_fr: "Stars Étincelantes", bloc_fr: "Épée et Bouclier" },
  ASR: { serie_fr: "Astres Radieux", bloc_fr: "Épée et Bouclier" },
  PGO: { serie_fr: "Pokémon GO", bloc_fr: "Épée et Bouclier" },
  LOR: { serie_fr: "Origine Perdue", bloc_fr: "Épée et Bouclier" },
  SIT: { serie_fr: "Tempête Argentée", bloc_fr: "Épée et Bouclier" },
  CRZ: { serie_fr: "Zénith Suprême", bloc_fr: "Épée et Bouclier" },
  SWSH: { serie_fr: "Promos Épée et Bouclier", bloc_fr: "Promo" },

  // === ÉCARLATE ET VIOLET ===
  SVI: { serie_fr: "Écarlate et Violet", bloc_fr: "Écarlate et Violet" },
  PAL: { serie_fr: "Évolutions à Paldea", bloc_fr: "Écarlate et Violet" },
  OBF: { serie_fr: "Flammes Obsidiennes", bloc_fr: "Écarlate et Violet" },
  MEW: { serie_fr: "151", bloc_fr: "Écarlate et Violet" },
  PAR: { serie_fr: "Faille Paradoxe", bloc_fr: "Écarlate et Violet" },
  PAF: { serie_fr: "Destinées de Paldea", bloc_fr: "Écarlate et Violet" },
  TEF: { serie_fr: "Forces Temporelles", bloc_fr: "Écarlate et Violet" },
  TWM: { serie_fr: "Mascarade Crépusculaire", bloc_fr: "Écarlate et Violet" },
  SFA: { serie_fr: "Fable Nébuleuse", bloc_fr: "Écarlate et Violet" },
  SCR: { serie_fr: "Couronne Stellaire", bloc_fr: "Écarlate et Violet" },
  SSP: { serie_fr: "Étincelles Déferlantes", bloc_fr: "Écarlate et Violet" },
  PRE: { serie_fr: "Évolutions Prismatiques", bloc_fr: "Écarlate et Violet" },
  JTG: { serie_fr: "Aventures Ensemble", bloc_fr: "Écarlate et Violet" },
  DRI: { serie_fr: "Rivalités Destinées", bloc_fr: "Écarlate et Violet" },
  WHT: { serie_fr: "Flamme Blanche", bloc_fr: "Écarlate et Violet" },
  BLK: { serie_fr: "Foudre Noire", bloc_fr: "Écarlate et Violet" },
  SVE: { serie_fr: "Énergies Écarlate et Violet", bloc_fr: "Écarlate et Violet" },
  SVP: { serie_fr: "Promos Écarlate et Violet", bloc_fr: "Promo" },

  // === MÉGA-ÉVOLUTION ===
  MEG: { serie_fr: "Méga-Évolution", bloc_fr: "Méga-Évolution" },
  PFL: { serie_fr: "Flammes Fantasmagoriques", bloc_fr: "Méga-Évolution" },
  ASC: { serie_fr: "Héros Transcendants", bloc_fr: "Méga-Évolution" },
  POR: { serie_fr: "Équilibre Parfait", bloc_fr: "Méga-Évolution" },
  CRI: { serie_fr: "Chaos Ascendant", bloc_fr: "Méga-Évolution" },
  PBL: { serie_fr: "Nuit Noire", bloc_fr: "Méga-Évolution" },
  "30C": { serie_fr: "30e Anniversaire", bloc_fr: "Méga-Évolution" },
  DLR: { serie_fr: "Règne Delta", bloc_fr: "Méga-Évolution" },
  MEE: { serie_fr: "Énergies Méga-Évolution", bloc_fr: "Méga-Évolution" },
  MEP: { serie_fr: "Promos Méga-Évolution", bloc_fr: "Promo" },
};

// Cache global en mémoire pour la planche de référence visuelle (lue une seule fois au démarrage)
let cachedReferenceSheetBase64: string | null = null;

function getReferenceSheetBase64(): string | null {
  if (cachedReferenceSheetBase64 !== null) {
    return cachedReferenceSheetBase64;
  }

  try {
    const referencePath = path.join(
      process.cwd(),
      "public",
      "reference-sets.jpg"
    );
    cachedReferenceSheetBase64 = readFileSync(referencePath).toString("base64");
    return cachedReferenceSheetBase64;
  } catch (err) {
    console.error(
      "[PokéVinted /api/analyze] Impossible de charger public/reference-sets.jpg :",
      err
    );
    return null;
  }
}

const SYSTEM_PROMPT = `Tu es un expert absolu du Jeu de Cartes à Collectionner Pokémon (JCC / Pokémon TCG) en français et à l'international.
Tu reçois DEUX images :
- Image 1 : La photo de la carte Pokémon à identifier.
- Image 2 : La planche officielle des logos et codes 3 lettres de TOUTES les extensions françaises du JCC Pokémon.

Compare visuellement le symbole ou le code 3 lettres situé en bas de la carte (Image 1) avec la planche officielle des extensions françaises (Image 2), et croise avec le numéro /XXX pour renvoyer le nom français exact indiqué à côté du logo correspondant.

Renvoie UNIQUEMENT un objet JSON valide contenant exactement ces 6 clés :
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

3. "serie_fr" (liste exhaustive officielle en français par bloc — INTERDICTION d'inventer ou de traduire mot à mot depuis l'anglais ; croise impérativement le logo/code sur l'Image 2, le numéro total /XXX et l'année de copyright) :
- Wizards : Set de base (/102), Jungle (/64), Fossile (/62), Base Set 2 (/130), Team Rocket (/82), Gym Heroes (/132), Gym Challenge (/132), Neo Genesis (/111), Neo Discovery (/75), Neo Revelation (/64), Neo Destiny (/105), Legendary Collection (/110), Expedition (/165), Aquapolis (/147), Skyridge (/144).
- EX : Rubis & Saphir (/109), Tempête de Sable (/100), Dragon (/97), Team Magma VS Team Aqua (/95), Légendes Oubliées (/101), Rouge Feu & Vert Feuille (/112), Team Rocket Returns (/109), Deoxys (/107), Émeraude (/106), Forces Cachées (/115), Espèces Delta (/113), Créateurs de Légendes (/92), Fantômes Holon (/110), Gardiens de Cristal (/100), Île des Dragons (/101), Gardiens du Pouvoir (/108).
- Diamant et Perle : Diamant & Perle (/130), Trésors Mystérieux (/123), Merveilles Secrètes (/132), Duels au Sommet (/106), Aube Majestueuse (/100), Éveil des Légendes (/146), Tempête (/100).
- Platine : Platine (/127), Rivaux Émergeants (/111), Vainqueurs Suprêmes (/147), Arceus (/99).
- HeartGold SoulSilver : HeartGold SoulSilver (/123), Déchaînement (/95), Indomptable (/90), Triomphe (/102), L'appel des légendes (/95).
- Noir et Blanc : Noir & Blanc (/114), Pouvoirs Émergents (/98), Nobles Victoires (/101), Destinées Futures (/99), Explorateurs Obscurs (/108), Dragons Exaltés (/124), Coffre des Dragons (/20), Frontières Franchies (/149), Tempête Plasma (/135), Glaciation Plasma (/116), Explosion Plasma (/101), Legendary Treasures (/113).
- XY : Bienvenue à Kalos (/39), XY (/146), Étincelles (/106), Poings Furieux (/111), Vigueur Spectrale (/119), Primo-Choc (/160), Double Danger (/34), Ciel Rugissant (/108), Origines Antiques (/98), Impulsion Turbo (/162), Rupture Turbo (/122), Générations (/83), Impact des Destins (/124), Offensive Vapeur (/114), Évolutions (/108).
- Soleil et Lune : Soleil et Lune (SUM /149), Gardiens Ascendants (GRI /145), Ombres Ardentes (BUS /147), Légendes Brillantes (SLG /73), Invasion Carmin (CIN /111), Ultra-Prisme (UPR /138), Lumière Interdite (FLI /131), Tempête Céleste (CES /168), Majesté des Dragons (DRM /70), Tonnerre Perdu (LOT /214), Duo de Choc (TEU /181), Détective Pikachu (DET /18), Alliance Infaillible (UNB /214), Harmonie des Esprits (UNM /236), Destinées Occultes (HIF /68), Éclipse Cosmique (CEC /236).
- Épée et Bouclier : Épée et Bouclier (SSH /202), Clash des Rebelles (RCL /192), Ténèbres Embrasées (DAA /189), La Voie du Maître (CPA /73), Voltage Éclatant (VIV /185), Destinées Radieuses (SHF /72), Styles de Combat (BST /163), Règne de Glace (CRE /198), Évolution Céleste (EVS /203), Célébrations (CEL /25), Poing de Fusion (FST /264), Stars Étincelantes (BRS /172), Astres Radieux (ASR /189), Pokémon GO (PGO /78), Origine Perdue (LOR /196), Tempête Argentée (SIT /195), Zénith Suprême (CRZ /159).
- Écarlate et Violet : Écarlate et Violet (SVI /198), Évolutions à Paldea (PAL /193), Flammes Obsidiennes (OBF /197), 151 (MEW /165), Faille Paradoxe (PAR /182), Destinées de Paldea (PAF /091), Forces Temporelles (TEF /162), Mascarade Crépusculaire (TWM /167), Fable Nébuleuse (SFA /064), Couronne Stellaire (SCR /142), Étincelles Déferlantes (SSP /191), Évolutions Prismatiques (PRE /131), Aventures Ensemble (JTG /159), Rivalités Destinées (DRI /182), Flamme Blanche (WHT /086), Foudre Noire (BLK /086), Énergies Écarlate et Violet (SVE).
- Méga-Évolution : Méga-Évolution (MEG /132), Flammes Fantasmagoriques (PFL /094), Héros Transcendants (ASC), Équilibre Parfait (POR), Chaos Ascendant (CRI), Nuit Noire (PBL), 30e Anniversaire (30C), Règne Delta (DLR), Énergies Méga-Évolution (MEE).
- Promo : Promos Black Star DP, Promos Black Star HeartGold SoulSilver, Promos Black Star Noir & Blanc, Promos X&Y, Promos Soleil et Lune (SMP), Promos Épée et Bouclier (SWSH), Promos Écarlate et Violet (SVP), Promos Méga-Évolution (MEP), Promo Black Star (Wizards, Nintendo).

4. "rarete_fr" :
Description courte en français de la rareté / finition pour s'insérer dans "Carte Pokémon [rarete_fr] à l'unité" (ex: "commune", "peu commune", "rare", "holographique", "reverse", "ultra rare ex", "full art", "Illustration Rare", "secrète", "V", "VMAX", "VSTAR", "GX", "EX").

5. "version_fr" :
Langue de la carte en français au féminin pour s'insérer dans "en version [version_fr] authentique" (ex: "française", "anglaise", "japonaise", "allemande", "espagnole", "italienne", "coréenne").

6. "foreign_sentence" :
- Si la carte est en FRANÇAIS : renvoie une chaîne vide "".
- Si la carte est ÉTRANGÈRE : renvoie une courte phrase claire en français (ex: "Attention : cette carte est en version anglaise (EN)." ou "Attention : cette carte est en version japonaise (JP).").

Si plusieurs cartes sont visibles sur l'Image 1, analyse uniquement la carte principale au premier plan / au centre.`;

const USER_PROMPT_WITH_REFERENCE =
  "Image 1 : photo de la carte Pokémon à identifier. Image 2 : planche officielle des logos et codes d'extensions françaises. Compare visuellement le symbole ou le code 3 lettres situé en bas de la carte (Image 1) avec la planche officielle des extensions françaises (Image 2), et croise avec le numéro /XXX pour renvoyer le nom français exact indiqué à côté du logo correspondant au format JSON demandé.";

const USER_PROMPT_FALLBACK =
  "Analyse cette carte Pokémon et renvoie uniquement l'objet JSON demandé.";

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

/**
 * Si Gemini renvoie un code 3 lettres brut (ex: "OBF", "DLR", "30C", "PBL", "SVE", "MEE")
 * comme serie_fr, le résout automatiquement vers son nom officiel français et son bloc via SET_CODE_MAP.
 */
function normalizeWithSetCodeMap(
  serie_fr: string,
  bloc_fr: string
): { serie_fr: string; bloc_fr: string } {
  const exactCode = SET_CODE_MAP[serie_fr.trim().toUpperCase()];
  if (exactCode) {
    return exactCode;
  }
  return { serie_fr, bloc_fr };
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
  referenceSheetBase64: string | null,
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

  const contents = referenceSheetBase64
    ? [
        {
          inlineData: {
            mimeType,
            data: imageBase64,
          },
        },
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: referenceSheetBase64,
          },
        },
        {
          text: USER_PROMPT_WITH_REFERENCE,
        },
      ]
    : [
        {
          inlineData: {
            mimeType,
            data: imageBase64,
          },
        },
        {
          text: USER_PROMPT_FALLBACK,
        },
      ];

  try {
    return await ai.models.generateContent({
      model: candidate.model,
      contents,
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

  const referenceSheetBase64 = getReferenceSheetBase64();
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
          referenceSheetBase64,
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
        const rawBlocFr =
          typeof parsed.bloc_fr === "string" ? parsed.bloc_fr.trim() : "";
        const rawSerieFr =
          typeof parsed.serie_fr === "string" ? parsed.serie_fr.trim() : "";
        const rarete_fr =
          typeof parsed.rarete_fr === "string" ? parsed.rarete_fr.trim() : "";
        const version_fr =
          typeof parsed.version_fr === "string" ? parsed.version_fr.trim() : "";
        const foreign_sentence =
          typeof parsed.foreign_sentence === "string"
            ? parsed.foreign_sentence.trim()
            : "";

        const resolved = normalizeWithSetCodeMap(rawSerieFr, rawBlocFr);
        const bloc_fr = resolved.bloc_fr;
        const serie_fr = resolved.serie_fr;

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
