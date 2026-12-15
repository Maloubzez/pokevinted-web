import type { AnalyzedCardData } from "./types";

export const HASHTAG_PREFIX = "kelian08";

export const FIXED_FOOTER_KEYWORDS =
  "Carte Pokémon officielle, envoi rapide et soigné sous sleeve et toploader. #pokemon #cartepokemon #tcgpokemon #pokemonfr #collectionpokemon";

const BLOCK_ABBREVIATIONS_MAP: Record<string, readonly string[]> = {
  ecarlateetviolet: ["#ev", "#sv", "#ecarlateetviolet"],
  scarletviolet: ["#ev", "#sv", "#ecarlateetviolet"],
  scarletandviolet: ["#ev", "#sv", "#ecarlateetviolet"],
  epeeetbouclier: ["#eb", "#swsh", "#epeeetbouclier"],
  swordshield: ["#eb", "#swsh", "#epeeetbouclier"],
  swordandshield: ["#eb", "#swsh", "#epeeetbouclier"],
  soleiletlune: ["#sl", "#sm", "#soleiletlune"],
  sunmoon: ["#sl", "#sm", "#soleiletlune"],
  sunandmoon: ["#sl", "#sm", "#soleiletlune"],
  xy: ["#xy", "#blocxy"],
  noiretblanc: ["#nb", "#bw", "#noiretblanc"],
  blackwhite: ["#nb", "#bw", "#noiretblanc"],
  blackandwhite: ["#nb", "#bw", "#noiretblanc"],
  lappeldeslegendes: ["#cl", "#col", "#lappeldeslegendes"],
  appeldeslegendes: ["#cl", "#col", "#lappeldeslegendes"],
  calloflegends: ["#cl", "#col", "#lappeldeslegendes"],
  heartgoldetsoulsilver: ["#hgss", "#heartgoldsoulsilver"],
  heartgoldsoulsilver: ["#hgss", "#heartgoldsoulsilver"],
  platine: ["#pl", "#pt", "#platine"],
  platinum: ["#pl", "#pt", "#platine"],
  diamantetperle: ["#dp", "#diamantetperle"],
  diamondpearl: ["#dp", "#diamantetperle"],
  diamondandpearl: ["#dp", "#diamantetperle"],
  ex: ["#ex", "#blocex"],
  blocex: ["#ex", "#blocex"],
  megaevolution: ["#me", "#megaevolution"],
  wizards: ["#wizards", "#wotc", "#vintage"],
  wotc: ["#wizards", "#wotc", "#vintage"],
  neo: ["#neo", "#wizards", "#wotc"],
  ecard: ["#ecard", "#wizards", "#wotc"],
  gym: ["#gym", "#wizards", "#wotc"],
  promo: ["#promo", "#cartepromo"],
};

/**
 * Normalizes a French Pokémon series or block for hashtag generation:
 * - Converts "&" to "et" (e.g. "Noir & Blanc" -> "noiretblanc")
 * - Expands French ligatures (œ -> oe, æ -> ae)
 * - Strips diacritics/accents via Unicode NFD
 * - Lowercases and removes all spaces, hyphens, and non-alphanumeric characters
 */
export function normalizeForHashtag(value: string): string {
  return value
    .replace(/&/g, "et")
    .replace(/œ/gi, "oe")
    .replace(/æ/gi, "ae")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function normalizeLanguageCode(language?: string): string {
  const cleaned = (language ?? "").trim().toUpperCase();
  return cleaned || "FR";
}

function formatBilingualLabel(
  originalValue: string | undefined,
  frenchValue: string,
  foreign: boolean
): string {
  const cleanFrench = frenchValue.trim();
  if (!foreign) return cleanFrench;

  const cleanOriginal = (originalValue ?? "").trim();
  if (
    cleanOriginal &&
    cleanFrench &&
    cleanOriginal.toLowerCase() !== cleanFrench.toLowerCase()
  ) {
    return `${cleanOriginal} / ${cleanFrench}`;
  }

  return cleanOriginal || cleanFrench;
}

/**
 * Generates the exact Vinted title:
 * - FR: `[Nom de la carte] [Numéro] - [Série]`
 * - Foreign: `[Nom d'origine / Nom FR] [Numéro] - [Série d'origine / Série FR] [LANG]`
 */
export function buildVintedTitle(
  data: Pick<
    AnalyzedCardData,
    "cardName" | "originalCardName" | "cardNumber" | "series" | "originalSeries" | "language"
  >
): string {
  const lang = normalizeLanguageCode(data.language);
  const foreign = lang !== "FR";

  const displayName = formatBilingualLabel(
    data.originalCardName,
    data.cardName,
    foreign
  );
  const displaySeries = formatBilingualLabel(
    data.originalSeries,
    data.series,
    foreign
  );
  const cleanNumber = (data.cardNumber ?? "").trim();

  const leftPart = [displayName, cleanNumber].filter(Boolean).join(" ");
  const baseTitle =
    leftPart && displaySeries
      ? `${leftPart} - ${displaySeries}`
      : leftPart || displaySeries;

  return foreign && baseTitle ? `${baseTitle} [${lang}]` : baseTitle;
}

/**
 * Generates the custom block hashtag using the fixed `kelian08` prefix (e.g. `#kelian08xy`).
 */
export function buildBlockHashtag(block: string): string {
  const normalizedBlock = normalizeForHashtag(block);
  if (!normalizedBlock) return "";
  return `#${HASHTAG_PREFIX}${normalizedBlock}`;
}

/**
 * Generates the custom series hashtag using the fixed `kelian08` prefix (e.g. `#kelian08primochoc`).
 */
export function buildSeriesHashtag(series: string): string {
  const normalizedSeries = normalizeForHashtag(series);
  if (!normalizedSeries) return "";
  return `#${HASHTAG_PREFIX}${normalizedSeries}`;
}

/**
 * Returns standard Vinted abbreviation hashtags for the detected Pokémon TCG block.
 */
export function getBlockAbbreviations(block: string): string[] {
  const normalized = normalizeForHashtag(block);
  if (!normalized) return [];

  const exact = BLOCK_ABBREVIATIONS_MAP[normalized];
  if (exact) {
    return [...exact];
  }

  for (const [key, tags] of Object.entries(BLOCK_ABBREVIATIONS_MAP)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return [...tags];
    }
  }

  return [`#${normalized}`];
}

/**
 * Builds the fixed footer keywords line, automatically appending detected block abbreviations without duplicates.
 */
export function buildFooterWithBlockAbbreviations(block: string): string {
  const baseFooter = FIXED_FOOTER_KEYWORDS.trim();
  const abbrevTags = getBlockAbbreviations(block);
  if (abbrevTags.length === 0) return baseFooter;

  const existingTokens = new Set(
    baseFooter
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
  );
  const missingTags = abbrevTags.filter(
    (tag) => !existingTokens.has(tag.toLowerCase())
  );

  if (missingTags.length === 0) return baseFooter;
  return `${baseFooter} ${missingTags.join(" ")}`;
}

/**
 * Generates the exact Vinted description structure:
 * ```text
 * [Titre complet] | Bloc [Nom du bloc en français]
 *
 * N'hésitez pas à m'envoyer un message si vous voulez plus de photos de la carte.
 *
 * Retrouvez mes autres cartes triées par bloc et par série :
 * #kelian08[nomdubloc]
 * #kelian08[nomdelaserie]
 *
 * [Bloc de mots-clés fixe de fin d'annonce, incluant automatiquement les abréviations du bloc détecté]
 * ```
 */
export function buildVintedDescription(
  data: Pick<
    AnalyzedCardData,
    | "cardName"
    | "originalCardName"
    | "cardNumber"
    | "series"
    | "originalSeries"
    | "block"
    | "language"
  >
): string {
  const fullTitle = buildVintedTitle(data);
  const cleanBlock = data.block.trim();
  const headerLine = cleanBlock
    ? `${fullTitle} | Bloc ${cleanBlock}`
    : fullTitle;

  const contactLine =
    "N'hésitez pas à m'envoyer un message si vous voulez plus de photos de la carte.";
  const sortingIntroLine =
    "Retrouvez mes autres cartes triées par bloc et par série :";

  const blockHashtag = buildBlockHashtag(data.block);
  const seriesHashtag = buildSeriesHashtag(data.series);
  const footerLine = buildFooterWithBlockAbbreviations(data.block);

  const lines: string[] = [headerLine, "", contactLine, "", sortingIntroLine];
  if (blockHashtag) lines.push(blockHashtag);
  if (seriesHashtag) lines.push(seriesHashtag);
  if (footerLine) {
    lines.push("", footerLine);
  }

  return lines.join("\n");
}
