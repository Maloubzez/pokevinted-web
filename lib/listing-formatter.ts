import type { AnalyzedCardData } from "./types";

export const HASHTAG_PREFIX = "kelian08";

const BLOC_ABBREVIATION_MAP: Record<string, string> = {
  wizards: "Wizards / WOTC",
  wotc: "Wizards / WOTC",
  ex: "EX",
  blocex: "EX",
  diamantetperle: "DP",
  platine: "PL / PT",
  heartgoldsoulsilver: "HGSS",
  heartgoldetsoulsilver: "HGSS",
  lappeldeslegendes: "CL / HGSS",
  noiretblanc: "NB / BW",
  xy: "XY",
  soleiletlune: "SL / SM",
  epeeetbouclier: "EB / SWSH",
  ecarlateetviolet: "EV / SV",
  megaevolution: "ME",
  promo: "Promo",
};

/**
 * Normalizes a French Pokémon block or series into a compact lowercase slug:
 * - Converts "&" to "et" (e.g. "Noir & Blanc" -> "noiretblanc")
 * - Expands French ligatures (œ -> oe, æ -> ae)
 * - Strips diacritics/accents via Unicode NFD
 * - Lowercases and removes all spaces, hyphens, and special characters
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
 * Returns the TCG block abbreviation displayed inside `Pokémon TCG ([BLOC_ABBREVIATION])`.
 */
export function getBlockAbbreviation(blocFr: string): string {
  const slug = normalizeForHashtag(blocFr);
  if (!slug) return "Pokémon";

  const exact = BLOC_ABBREVIATION_MAP[slug];
  if (exact) return exact;

  for (const [key, abbrev] of Object.entries(BLOC_ABBREVIATION_MAP)) {
    if (slug.includes(key) || key.includes(slug)) {
      return abbrev;
    }
  }

  return blocFr.trim() || "Pokémon";
}

export function buildBlockHashtag(blocFr: string): string {
  const slug = normalizeForHashtag(blocFr);
  return slug ? `#${HASHTAG_PREFIX}${slug}` : "";
}

export function buildSeriesHashtag(serieFr: string): string {
  const slug = normalizeForHashtag(serieFr);
  return slug ? `#${HASHTAG_PREFIX}${slug}` : "";
}

export function buildVintedTitle(data: Pick<AnalyzedCardData, "title">): string {
  return data.title.trim();
}

/**
 * Builds the exact Vinted description:
 * ```text
 * [title] | Bloc [bloc_fr]
 *
 * N'hésitez pas à m'envoyer un message si vous voulez plus de photos de la carte.
 *
 * Retrouvez mes autres cartes triées par bloc et par série :
 * #kelian08[bloc_slug]
 * #kelian08[serie_slug]
 *
 * Carte Pokémon [rarete_fr] à l'unité idéale pour compléter votre collection Pokémon TCG ([BLOC_ABBREVIATION]), en version [version_fr] authentique. [foreign_sentence si étrangère]
 * ```
 */
export function buildVintedDescription(data: AnalyzedCardData): string {
  const title = data.title.trim();
  const blocFr = data.bloc_fr.trim();
  const serieFr = data.serie_fr.trim();
  const rareteFr = data.rarete_fr.trim() || "officielle";
  const versionFr = data.version_fr.trim() || "française";
  const foreignSentence = data.foreign_sentence.trim();

  const headerLine = blocFr ? `${title} | Bloc ${blocFr}` : title;
  const contactLine =
    "N'hésitez pas à m'envoyer un message si vous voulez plus de photos de la carte.";
  const sortingIntroLine =
    "Retrouvez mes autres cartes triées par bloc et par série :";

  const blockHashtag = buildBlockHashtag(blocFr);
  const seriesHashtag = buildSeriesHashtag(serieFr);
  const blocAbbrev = getBlockAbbreviation(blocFr);

  const baseFooter = `Carte Pokémon ${rareteFr} à l'unité idéale pour compléter votre collection Pokémon TCG (${blocAbbrev}), en version ${versionFr} authentique.`;
  const footerLine = foreignSentence
    ? `${baseFooter} ${foreignSentence}`
    : baseFooter;

  const lines: string[] = [headerLine, "", contactLine, "", sortingIntroLine];
  if (blockHashtag) lines.push(blockHashtag);
  if (seriesHashtag) lines.push(seriesHashtag);
  lines.push("", footerLine);

  return lines.join("\n");
}
