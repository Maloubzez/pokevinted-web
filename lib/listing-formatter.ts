import type { AnalyzedCardData, PokeVintedSettings } from "./types";

export const SETTINGS_STORAGE_KEY = "pokevinted_settings_v1";

export const DEFAULT_SETTINGS: PokeVintedSettings = {
  footerKeywords:
    "Carte Pokémon officielle, envoi rapide et soigné sous sleeve et toploader. #pokemon #cartepokemon #tcgpokemon #pokemonfr #collectionpokemon",
  blockHashtagPrefix: "kelian08",
  seriesHashtagPrefix: "kelian02",
};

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
};

/**
 * Normalizes a French Pokémon series, block, or prefix for hashtag generation:
 * - Converts "&" to "et" (e.g. "Noir & Blanc" -> "noiretblanc")
 * - Expands French ligatures (œ -> oe, æ -> ae)
 * - Strips diacritics/accents via Unicode NFD
 * - Lowercases and removes all spaces and non-alphanumeric characters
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

export function isForeignLanguage(language?: string): boolean {
  return normalizeLanguageCode(language) !== "FR";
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
 *   (e.g. `Dracaufeu ex 125/197 - Flammes Obsidiennes`)
 * - Foreign: `[Nom d'origine / Nom FR] [Numéro] - [Série d'origine / Série FR] [LANG]`
 *   (e.g. `Charizard ex / Dracaufeu ex 125/197 - Obsidian Flames / Flammes Obsidiennes [EN]`)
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
 * Generates the custom block hashtag: `#[blockPrefix][nomdubloc]` (e.g. `#kelian08ecarlateetviolet`)
 */
export function buildBlockHashtag(block: string, blockPrefix: string): string {
  const cleanPrefix = normalizeForHashtag(blockPrefix);
  const normalizedBlock = normalizeForHashtag(block);
  if (!normalizedBlock) return "";
  return `#${cleanPrefix}${normalizedBlock}`;
}

/**
 * Generates the custom series hashtag: `#[seriesPrefix][nomdelaserie]` (e.g. `#kelian02flammesobsidiennes`)
 */
export function buildSeriesHashtag(
  series: string,
  seriesPrefix: string
): string {
  const cleanPrefix = normalizeForHashtag(seriesPrefix);
  const normalizedSeries = normalizeForHashtag(series);
  if (!normalizedSeries) return "";
  return `#${cleanPrefix}${normalizedSeries}`;
}

/**
 * Returns standard Vinted abbreviation hashtags for the detected Pokémon TCG block
 * (e.g. Écarlate et Violet -> `#ev #sv #ecarlateetviolet`).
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
 * Appends the detected block's abbreviation hashtags to the user's fixed footer keywords
 * without duplicating tags already present in the footer.
 */
export function buildFooterWithBlockAbbreviations(
  footerKeywords: string,
  block: string
): string {
  const baseFooter = footerKeywords.trim();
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
  return baseFooter
    ? `${baseFooter} ${missingTags.join(" ")}`
    : missingTags.join(" ");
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
 * #kelian02[nomdelaserie]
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
  >,
  settings: PokeVintedSettings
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

  const blockHashtag = buildBlockHashtag(
    data.block,
    settings.blockHashtagPrefix
  );
  const seriesHashtag = buildSeriesHashtag(
    data.series,
    settings.seriesHashtagPrefix
  );

  const footerLine = buildFooterWithBlockAbbreviations(
    settings.footerKeywords,
    data.block
  );

  const lines: string[] = [headerLine, "", contactLine, "", sortingIntroLine];
  if (blockHashtag) lines.push(blockHashtag);
  if (seriesHashtag) lines.push(seriesHashtag);
  if (footerLine) {
    lines.push("", footerLine);
  }

  return lines.join("\n");
}
