import type { AnalyzedCardData, PokeVintedSettings } from "./types";

export const SETTINGS_STORAGE_KEY = "pokevinted_settings_v1";

export const DEFAULT_SETTINGS: PokeVintedSettings = {
  footerKeywords:
    "Carte Pokémon officielle française, envoi rapide et soigné sous sleeve et toploader. #pokemon #cartepokemon #tcgpokemon #pokemonfr #collectionpokemon",
  hashtagPrefix: "kelian08",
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

/**
 * Generates the exact Vinted title:
 * [Nom de la carte] - [Série/Extension]
 */
export function buildVintedTitle(
  cardName: string,
  series: string
): string {
  const cleanName = cardName.trim();
  const cleanSeries = series.trim();
  if (cleanName && cleanSeries) {
    return `${cleanName} - ${cleanSeries}`;
  }
  return cleanName || cleanSeries;
}

/**
 * Generates the dynamic custom hashtags line:
 * #[prefix][serie_normalisee] #[prefix][bloc_normalise]
 */
export function buildCustomHashtags(
  series: string,
  block: string,
  hashtagPrefix: string
): string {
  const cleanPrefix = normalizeForHashtag(hashtagPrefix);
  const normalizedSeries = normalizeForHashtag(series);
  const normalizedBlock = normalizeForHashtag(block);

  const tags: string[] = [];
  if (normalizedSeries) {
    tags.push(`#${cleanPrefix}${normalizedSeries}`);
  }
  if (normalizedBlock) {
    tags.push(`#${cleanPrefix}${normalizedBlock}`);
  }

  return tags.join(" ");
}

/**
 * Generates the exact 8-line Vinted description structure:
 * Line 1: [Nom de la carte] - [Série/Extension]
 * Line 2: Bloc : [Nom du bloc]
 * Line 3: (empty)
 * Line 4: Me contacter pour plus de photos.
 * Line 5: (empty)
 * Line 6: #[prefix][serie_normalisee] #[prefix][bloc_normalise]
 * Line 7: (empty)
 * Line 8: [Bloc fixe de mots-clés utilisateur]
 */
export function buildVintedDescription(
  data: Pick<AnalyzedCardData, "cardName" | "series" | "block">,
  settings: PokeVintedSettings
): string {
  const line1 = buildVintedTitle(data.cardName, data.series);
  const line2 = `Bloc : ${data.block.trim()}`;
  const line4 = "Me contacter pour plus de photos.";
  const line6 = buildCustomHashtags(
    data.series,
    data.block,
    settings.hashtagPrefix
  );
  const line8 = settings.footerKeywords.trim();

  const lines = [line1, line2, "", line4, "", line6];
  if (line8) {
    lines.push("", line8);
  }
  return lines.join("\n");
}
