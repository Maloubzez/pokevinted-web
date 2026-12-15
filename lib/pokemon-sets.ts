function normalizeKey(value: string): string {
  return value
    .replace(/&/g, "et")
    .replace(/œ/gi, "oe")
    .replace(/æ/gi, "ae")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export const OFFICIAL_POKEMON_BLOCKS = [
  "Wizards",
  "EX",
  "Diamant et Perle",
  "Platine",
  "HeartGold SoulSilver",
  "Noir et Blanc",
  "XY",
  "Soleil et Lune",
  "Épée et Bouclier",
  "Écarlate et Violet",
  "Méga-Évolution",
  "Promo",
] as const;

export type OfficialPokemonBlock = (typeof OFFICIAL_POKEMON_BLOCKS)[number];

export interface OfficialPokemonSet {
  series: string;
  block: OfficialPokemonBlock;
  total: number;
  codes?: readonly string[];
  aliases?: readonly string[];
}

export const OFFICIAL_POKEMON_SETS: readonly OfficialPokemonSet[] = [
  // === WIZARDS ===
  { series: "Set de Base", block: "Wizards", total: 102, aliases: ["Base Set", "Edition de Base", "Set de Base 2"] },
  { series: "Jungle", block: "Wizards", total: 64 },
  { series: "Fossile", block: "Wizards", total: 62, aliases: ["Fossil"] },
  { series: "Team Rocket", block: "Wizards", total: 82 },
  { series: "Gym Heroes", block: "Wizards", total: 132 },
  { series: "Gym Challenge", block: "Wizards", total: 132 },
  { series: "Neo Genesis", block: "Wizards", total: 111 },
  { series: "Neo Discovery", block: "Wizards", total: 75 },
  { series: "Neo Revelation", block: "Wizards", total: 64 },
  { series: "Neo Destiny", block: "Wizards", total: 105 },
  { series: "Legendary Collection", block: "Wizards", total: 110 },
  { series: "Expedition", block: "Wizards", total: 165, aliases: ["Expédition", "Expedition Base Set"] },
  { series: "Aquapolis", block: "Wizards", total: 147 },
  { series: "Skyridge", block: "Wizards", total: 144 },

  // === EX ===
  { series: "EX Rubis & Saphir", block: "EX", total: 109, aliases: ["Rubis & Saphir", "Rubis et Saphir", "EX Rubis et Saphir"] },
  { series: "EX Tempête de Sable", block: "EX", total: 100, aliases: ["Tempête de Sable"] },
  { series: "EX Dragon", block: "EX", total: 97, aliases: ["Dragon"] },
  { series: "EX Team Magma vs Team Aqua", block: "EX", total: 95, aliases: ["Team Magma vs Team Aqua"] },
  { series: "EX Légendes Oubliées", block: "EX", total: 101, aliases: ["Légendes Oubliées"] },
  { series: "EX Rouge Feu & Vert Feuille", block: "EX", total: 112, aliases: ["Rouge Feu & Vert Feuille", "Rouge Feu et Vert Feuille", "EX Rouge Feu et Vert Feuille"] },
  { series: "EX Team Rocket Returns", block: "EX", total: 109, aliases: ["Team Rocket Returns"] },
  { series: "EX Deoxys", block: "EX", total: 107, aliases: ["Deoxys"] },
  { series: "EX Émeraude", block: "EX", total: 106, aliases: ["Émeraude"] },
  { series: "EX Forces Cachées", block: "EX", total: 115, aliases: ["Forces Cachées"] },
  { series: "EX Espèces Delta", block: "EX", total: 113, aliases: ["Espèces Delta"] },
  { series: "EX Créateurs de Légendes", block: "EX", total: 92, aliases: ["Créateurs de Légendes"] },
  { series: "EX Fantômes Holon", block: "EX", total: 110, aliases: ["Fantômes Holon"] },
  { series: "EX Gardiens de Cristal", block: "EX", total: 100, aliases: ["Gardiens de Cristal"] },
  { series: "EX Île des Dragons", block: "EX", total: 101, aliases: ["Île des Dragons", "Ile des Dragons"] },
  { series: "EX Gardiens du Pouvoir", block: "EX", total: 108, aliases: ["Gardiens du Pouvoir"] },

  // === DIAMANT ET PERLE ===
  { series: "Diamant & Perle", block: "Diamant et Perle", total: 130, aliases: ["Diamant et Perle"] },
  { series: "Trésors Mystérieux", block: "Diamant et Perle", total: 123, aliases: ["DP Trésors Mystérieux"] },
  { series: "Merveilles Secrètes", block: "Diamant et Perle", total: 132, aliases: ["DP Merveilles Secrètes"] },
  { series: "Duels au Sommet", block: "Diamant et Perle", total: 106, aliases: ["DP Duels au Sommet"] },
  { series: "Aube Majestueuse", block: "Diamant et Perle", total: 100, aliases: ["DP Aube Majestueuse"] },
  { series: "Éveil des Légendes", block: "Diamant et Perle", total: 146, aliases: ["DP Éveil des Légendes"] },
  { series: "Tempête", block: "Diamant et Perle", total: 100, aliases: ["DP Tempête"] },

  // === PLATINE ===
  { series: "Platine", block: "Platine", total: 127 },
  { series: "Rivaux Émergeants", block: "Platine", total: 111, aliases: ["Rivaux Émergents", "Platine Rivaux Émergeants"] },
  { series: "Vainqueurs Suprêmes", block: "Platine", total: 147, aliases: ["Platine Vainqueurs Suprêmes"] },
  { series: "Arceus", block: "Platine", total: 99, aliases: ["Platine Arceus"] },

  // === HEARTGOLD SOULSILVER ===
  { series: "HeartGold SoulSilver", block: "HeartGold SoulSilver", total: 123, aliases: ["HeartGold & SoulSilver", "HGSS"] },
  { series: "Déchaînement", block: "HeartGold SoulSilver", total: 95, aliases: ["HGSS Déchaînement"] },
  { series: "Indomptable", block: "HeartGold SoulSilver", total: 90, aliases: ["HGSS Indomptable"] },
  { series: "Triomphe", block: "HeartGold SoulSilver", total: 102, aliases: ["HGSS Triomphe"] },
  { series: "L'Appel des Légendes", block: "HeartGold SoulSilver", total: 95, aliases: ["Appel des Légendes"] },

  // === NOIR ET BLANC ===
  { series: "Noir & Blanc", block: "Noir et Blanc", total: 114, aliases: ["Noir et Blanc"] },
  { series: "Pouvoirs Émergents", block: "Noir et Blanc", total: 98, aliases: ["NB Pouvoirs Émergents"] },
  { series: "Nobles Victoires", block: "Noir et Blanc", total: 101, aliases: ["NB Nobles Victoires"] },
  { series: "Destinées Futures", block: "Noir et Blanc", total: 99, aliases: ["NB Destinées Futures"] },
  { series: "Explorateurs Obscurs", block: "Noir et Blanc", total: 108, aliases: ["NB Explorateurs Obscurs"] },
  { series: "Dragons Exaltés", block: "Noir et Blanc", total: 124, aliases: ["NB Dragons Exaltés"] },
  { series: "Coffre des Dragons", block: "Noir et Blanc", total: 20, aliases: ["NB Coffre des Dragons"] },
  { series: "Frontières Franchies", block: "Noir et Blanc", total: 149, aliases: ["NB Frontières Franchies"] },
  { series: "Tempête Plasma", block: "Noir et Blanc", total: 135, aliases: ["NB Tempête Plasma"] },
  { series: "Glaciation Plasma", block: "Noir et Blanc", total: 116, aliases: ["NB Glaciation Plasma"] },
  { series: "Explosion Plasma", block: "Noir et Blanc", total: 101, aliases: ["NB Explosion Plasma"] },
  { series: "Trésors Légendaires", block: "Noir et Blanc", total: 113, aliases: ["NB Trésors Légendaires"] },

  // === XY ===
  { series: "Bienvenue à Kalos", block: "XY", total: 39, aliases: ["XY Bienvenue à Kalos"] },
  { series: "XY", block: "XY", total: 146, aliases: ["XY Set de Base", "XY Base"] },
  { series: "Étincelles", block: "XY", total: 106, aliases: ["XY Étincelles"] },
  { series: "Poings Furieux", block: "XY", total: 111, aliases: ["XY Poings Furieux"] },
  { series: "Vigueur Spectrale", block: "XY", total: 119, aliases: ["XY Vigueur Spectrale"] },
  { series: "Primo-Choc", block: "XY", total: 160, aliases: ["XY Primo-Choc", "Primo Choc"] },
  { series: "Double Danger", block: "XY", total: 34, aliases: ["XY Double Danger"] },
  { series: "Ciel Rugissant", block: "XY", total: 108, aliases: ["XY Ciel Rugissant"] },
  { series: "Origines Antiques", block: "XY", total: 98, aliases: ["XY Origines Antiques"] },
  { series: "Impulsion Turbo", block: "XY", total: 162, aliases: ["XY Impulsion Turbo"] },
  { series: "Rupture Turbo", block: "XY", total: 122, aliases: ["XY Rupture Turbo"] },
  { series: "Générations", block: "XY", total: 83, aliases: ["XY Générations"] },
  { series: "Impact des Destins", block: "XY", total: 124, aliases: ["XY Impact des Destins"] },
  { series: "Offensive Vapeur", block: "XY", total: 114, aliases: ["XY Offensive Vapeur"] },
  { series: "Évolutions", block: "XY", total: 108, aliases: ["XY Évolutions"] },

  // === SOLEIL ET LUNE ===
  { series: "Soleil et Lune", block: "Soleil et Lune", total: 149, codes: ["SUM", "SL01"], aliases: ["Soleil & Lune"] },
  { series: "Gardiens Ascendants", block: "Soleil et Lune", total: 145, codes: ["GRI", "SL02"] },
  { series: "Ombres Ardentes", block: "Soleil et Lune", total: 147, codes: ["BUS", "SL03"] },
  { series: "Légendes Brillantes", block: "Soleil et Lune", total: 73, codes: ["SLG", "SL3.5"] },
  { series: "Invasion Carmin", block: "Soleil et Lune", total: 111, codes: ["CIN", "SL04"] },
  { series: "Ultra-Prisme", block: "Soleil et Lune", total: 156, codes: ["UPR", "SL05"], aliases: ["Ultra Prisme"] },
  { series: "Lumière Interdite", block: "Soleil et Lune", total: 131, codes: ["FLI", "SL06"] },
  { series: "Tempête Céleste", block: "Soleil et Lune", total: 168, codes: ["CES", "SL07"] },
  { series: "Majesté des Dragons", block: "Soleil et Lune", total: 70, codes: ["DRM", "SL7.5"] },
  { series: "Tonnerre Perdu", block: "Soleil et Lune", total: 214, codes: ["LOT", "SL08"] },
  { series: "Duo de Choc", block: "Soleil et Lune", total: 181, codes: ["TEU", "SL09"] },
  { series: "Détective Pikachu", block: "Soleil et Lune", total: 18, codes: ["DET"] },
  { series: "Alliance Infaillible", block: "Soleil et Lune", total: 214, codes: ["UNB", "SL10"] },
  { series: "Harmonie des Esprits", block: "Soleil et Lune", total: 236, codes: ["UNM", "SL11"] },
  { series: "Destinées Occultes", block: "Soleil et Lune", total: 68, codes: ["HIF", "SL11.5"] },
  { series: "Éclipse Cosmique", block: "Soleil et Lune", total: 236, codes: ["CEC", "SL12"] },

  // === ÉPÉE ET BOUCLIER ===
  { series: "Épée et Bouclier", block: "Épée et Bouclier", total: 202, codes: ["SSH", "SWSH01", "EB01"], aliases: ["Épée & Bouclier"] },
  { series: "Clash des Rebelles", block: "Épée et Bouclier", total: 192, codes: ["RCL", "SWSH02", "EB02"] },
  { series: "Ténèbres Embrasées", block: "Épée et Bouclier", total: 189, codes: ["DAA", "SWSH03", "EB03"] },
  { series: "La Voie du Maître", block: "Épée et Bouclier", total: 73, codes: ["CPA", "SWSH3.5", "EB3.5"], aliases: ["Voie du Maître"] },
  { series: "Voltage Éclatant", block: "Épée et Bouclier", total: 185, codes: ["VIV", "SWSH04", "EB04"] },
  { series: "Destinées Radieuses", block: "Épée et Bouclier", total: 72, codes: ["SHF", "SWSH4.5", "EB4.5"] },
  { series: "Styles de Combat", block: "Épée et Bouclier", total: 163, codes: ["BST", "SWSH05", "EB05"] },
  { series: "Règne de Glace", block: "Épée et Bouclier", total: 198, codes: ["CRE", "SWSH06", "EB06"] },
  { series: "Évolutions Célestes", block: "Épée et Bouclier", total: 203, codes: ["EVS", "SWSH07", "EB07"] },
  { series: "Célébrations", block: "Épée et Bouclier", total: 25, codes: ["CEL"] },
  { series: "Poing de Fusion", block: "Épée et Bouclier", total: 264, codes: ["FST", "SWSH08", "EB08"] },
  { series: "Stars Étincelantes", block: "Épée et Bouclier", total: 172, codes: ["BRS", "SWSH09", "EB09"] },
  { series: "Astres Radieux", block: "Épée et Bouclier", total: 189, codes: ["ASR", "SWSH10", "EB10"] },
  { series: "Pokémon GO", block: "Épée et Bouclier", total: 78, codes: ["PGO", "EB10.5"] },
  { series: "Origine Perdue", block: "Épée et Bouclier", total: 196, codes: ["LOR", "SWSH11", "EB11"] },
  { series: "Tempête Argentée", block: "Épée et Bouclier", total: 195, codes: ["SIT", "SWSH12", "EB12"] },
  { series: "Zénith Suprême", block: "Épée et Bouclier", total: 159, codes: ["CRZ", "SWSH12.5", "EB12.5"] },

  // === ÉCARLATE ET VIOLET ===
  { series: "Écarlate et Violet", block: "Écarlate et Violet", total: 198, codes: ["SVI", "SV01", "EV01"], aliases: ["Écarlate & Violet"] },
  { series: "Évolutions à Paldea", block: "Écarlate et Violet", total: 193, codes: ["PAL", "SV02", "EV02"] },
  { series: "Flammes Obsidiennes", block: "Écarlate et Violet", total: 197, codes: ["OBF", "SV03", "EV03"] },
  { series: "151", block: "Écarlate et Violet", total: 165, codes: ["MEW", "SV3.5", "EV3.5"], aliases: ["Pokémon 151", "EV 151", "Écarlate et Violet 151"] },
  { series: "Faille Paradoxe", block: "Écarlate et Violet", total: 182, codes: ["PAR", "SV04", "EV04"] },
  { series: "Destinées de Paldea", block: "Écarlate et Violet", total: 91, codes: ["PAF", "SV4.5", "EV4.5"] },
  { series: "Forces Temporelles", block: "Écarlate et Violet", total: 162, codes: ["TEF", "SV05", "EV05"] },
  { series: "Mascarade Crépusculaire", block: "Écarlate et Violet", total: 167, codes: ["TWM", "SV06", "EV06"] },
  { series: "Fable Nébuleuse", block: "Écarlate et Violet", total: 64, codes: ["SFA", "SV6.5", "EV6.5"] },
  { series: "Couronne Stellaire", block: "Écarlate et Violet", total: 142, codes: ["SCR", "SV07", "EV07"] },
  { series: "Étincelles Déferlantes", block: "Écarlate et Violet", total: 191, codes: ["SSP", "SV08", "EV08"] },
  { series: "Évolutions Prismatiques", block: "Écarlate et Violet", total: 131, codes: ["PRE", "SV8.5", "EV8.5"] },
  { series: "Aventures Ensemble", block: "Écarlate et Violet", total: 159, codes: ["JTG", "SV09", "EV09"] },
  { series: "Rivalités Destinées", block: "Écarlate et Violet", total: 182, codes: ["DRI", "SV10", "EV10"] },
  { series: "Foudre Noire", block: "Écarlate et Violet", total: 86, codes: ["BLK", "SV10.5", "EV10.5"] },
  { series: "Flamme Blanche", block: "Écarlate et Violet", total: 86, codes: ["WHT", "SV10.5", "EV10.5"] },

  // === MÉGA-ÉVOLUTION ===
  { series: "Méga-Évolution", block: "Méga-Évolution", total: 132, codes: ["MEG", "ME01"], aliases: ["Méga Évolution", "Mega Evolution"] },
  { series: "Flammes Fantasmagoriques", block: "Méga-Évolution", total: 94, codes: ["PFL", "ME02"] },
  { series: "Héros Transcendants", block: "Méga-Évolution", total: 217, codes: ["ASC", "ME2.5"] },
  { series: "Équilibre Parfait", block: "Méga-Évolution", total: 88, codes: ["POR", "ME03"] },

  // === PROMO ===
  { series: "Promo Wizards", block: "Promo", total: 53, aliases: ["Wizards Black Star Promos"] },
  { series: "Promo Nintendo", block: "Promo", total: 40, aliases: ["Nintendo Black Star Promos", "Promo EX"] },
  { series: "Promo Diamant et Perle", block: "Promo", total: 56, aliases: ["Promo DP", "DP Black Star Promos"] },
  { series: "Promo HGSS", block: "Promo", total: 25, aliases: ["Promo HeartGold SoulSilver", "HGSS Black Star Promos"] },
  { series: "Promo Noir et Blanc", block: "Promo", total: 101, aliases: ["Promo Noir & Blanc", "Promo NB", "BW Black Star Promos"] },
  { series: "Promo XY", block: "Promo", total: 211, aliases: ["XY Black Star Promos"] },
  { series: "Promo Soleil et Lune", block: "Promo", total: 248, codes: ["SMP"], aliases: ["Promo SL", "SM Black Star Promos"] },
  { series: "Promo Épée et Bouclier", block: "Promo", total: 307, codes: ["SWSH"], aliases: ["Promo EB", "SWSH Black Star Promos"] },
  { series: "Promo Écarlate et Violet", block: "Promo", total: 200, codes: ["SVP"], aliases: ["Promo EV", "SVP Black Star Promos"] },
  { series: "Promo Méga-Évolution", block: "Promo", total: 50, codes: ["MEP"], aliases: ["Promo ME"] },
  { series: "Promo McDonald's", block: "Promo", total: 15, aliases: ["Collection McDonald's", "McDonald's"] },
];

export const OFFICIAL_POKEMON_SERIES: string[] = Array.from(
  new Set(OFFICIAL_POKEMON_SETS.map((entry) => entry.series))
);

export const OFFICIAL_POKEMON_BLOCKS_LIST: string[] = [...OFFICIAL_POKEMON_BLOCKS];

const SET_BY_NORMALIZED_NAME = new Map<string, OfficialPokemonSet>();
const SET_BY_CODE = new Map<string, OfficialPokemonSet>();

for (const entry of OFFICIAL_POKEMON_SETS) {
  SET_BY_NORMALIZED_NAME.set(normalizeKey(entry.series), entry);
  if (entry.aliases) {
    for (const alias of entry.aliases) {
      SET_BY_NORMALIZED_NAME.set(normalizeKey(alias), entry);
    }
  }
  if (entry.codes) {
    for (const code of entry.codes) {
      const upper = code.toUpperCase();
      if (!SET_BY_CODE.has(upper)) {
        SET_BY_CODE.set(upper, entry);
      } else {
        SET_BY_CODE.delete(upper);
      }
    }
  }
}

/**
 * Extracts the numeric denominator `/XXX` from a standard card number like `125/197` or `040/090`.
 * Returns null for promo codes (`SWSH039`) or subset numbers (`TG05/TG30`).
 */
export function extractNumericDenominator(cardNumber: string): number | null {
  const match = cardNumber.trim().match(/^\d+\s*\/\s*(\d+)$/);
  if (!match) return null;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Looks for an explicit official 3-letter/alphanumeric set code (e.g. `OBF`, `MEW`, `EVS`, `SVI`)
 * inside `observedDetails` or `cardNumber`.
 */
function findSetByExplicitCode(
  observedDetails: string,
  cardNumber: string
): OfficialPokemonSet | null {
  const tokens = `${observedDetails} ${cardNumber}`
    .toUpperCase()
    .match(/\b[A-Z]{2,4}\d{0,2}(?:\.5)?\b/g);
  if (!tokens) return null;

  for (const token of tokens) {
    const match = SET_BY_CODE.get(token);
    if (match) return match;
  }
  return null;
}

export interface SetValidationResult {
  series: string;
  block: string;
  wasCorrected: boolean;
  correctionReason?: string;
}

/**
 * Strictly validates Gemini's `series` and `block` against the official French Pokémon TCG dictionary
 * and ALWAYS forces the official `block` corresponding to the identified `series`.
 */
export function validateAndCorrectOfficialSet(
  rawSeries: string,
  rawBlock: string,
  cardNumber: string,
  observedDetails: string
): SetValidationResult {
  const cleanSeries = rawSeries.trim();
  const cleanBlock = rawBlock.trim();
  const denominator = extractNumericDenominator(cardNumber);

  // 1. High-certainty match: explicit 3-letter set code + matching `/XXX` denominator
  const codeMatch = findSetByExplicitCode(observedDetails, cardNumber);
  if (codeMatch && (denominator === null || codeMatch.total === denominator)) {
    const seriesChanged =
      normalizeKey(cleanSeries) !== normalizeKey(codeMatch.series);
    const blockChanged =
      normalizeKey(cleanBlock) !== normalizeKey(codeMatch.block);
    return {
      series: codeMatch.series,
      block: codeMatch.block,
      wasCorrected: seriesChanged || blockChanged,
      correctionReason:
        seriesChanged || blockChanged
          ? `Corrigé via code d'extension officiel (${codeMatch.codes?.[0] ?? ""}) et dénominateur /${codeMatch.total}`
          : undefined,
    };
  }

  // 2. Dictionary lookup by series name (or alias) -> ALWAYS force exact official French series & block
  const normalizedSeries = normalizeKey(cleanSeries);
  const nameMatch = SET_BY_NORMALIZED_NAME.get(normalizedSeries);
  if (nameMatch) {
    const blockChanged =
      normalizeKey(cleanBlock) !== normalizeKey(nameMatch.block);
    const seriesChanged = cleanSeries !== nameMatch.series;
    return {
      series: nameMatch.series,
      block: nameMatch.block,
      wasCorrected: blockChanged || seriesChanged,
      correctionReason: blockChanged
        ? `Bloc forcé automatiquement : "${cleanBlock}" -> "${nameMatch.block}" pour la série "${nameMatch.series}"`
        : undefined,
    };
  }

  // 3. Fallback: if series wasn't matched by name, resolve via explicit set code if present
  if (codeMatch) {
    return {
      series: codeMatch.series,
      block: codeMatch.block,
      wasCorrected: true,
      correctionReason: `Série inconnue "${cleanSeries}" résolue via code d'extension (${codeMatch.codes?.[0] ?? ""})`,
    };
  }

  return {
    series: cleanSeries,
    block: cleanBlock,
    wasCorrected: false,
  };
}
