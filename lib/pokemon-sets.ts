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

export interface SeriesCatalogEntry {
  series: string;
  block: OfficialPokemonBlock;
  totalCards: number;
  setCode: string | null;
  copyrightYears: readonly number[];
  extraCodes?: readonly string[];
  aliases?: readonly string[];
}

export const SERIES_CATALOG: readonly SeriesCatalogEntry[] = [
  // === WIZARDS ===
  { series: "Set de Base", block: "Wizards", totalCards: 102, setCode: null, copyrightYears: [1999, 2000], aliases: ["Base Set", "Edition de Base", "Set de Base 2"] },
  { series: "Jungle", block: "Wizards", totalCards: 64, setCode: null, copyrightYears: [1999, 2000] },
  { series: "Fossile", block: "Wizards", totalCards: 62, setCode: null, copyrightYears: [1999, 2000], aliases: ["Fossil"] },
  { series: "Team Rocket", block: "Wizards", totalCards: 82, setCode: null, copyrightYears: [2000] },
  { series: "Gym Heroes", block: "Wizards", totalCards: 132, setCode: null, copyrightYears: [2000] },
  { series: "Gym Challenge", block: "Wizards", totalCards: 132, setCode: null, copyrightYears: [2000] },
  { series: "Neo Genesis", block: "Wizards", totalCards: 111, setCode: null, copyrightYears: [2000, 2001] },
  { series: "Neo Discovery", block: "Wizards", totalCards: 75, setCode: null, copyrightYears: [2001] },
  { series: "Neo Revelation", block: "Wizards", totalCards: 64, setCode: null, copyrightYears: [2001] },
  { series: "Neo Destiny", block: "Wizards", totalCards: 105, setCode: null, copyrightYears: [2002] },
  { series: "Legendary Collection", block: "Wizards", totalCards: 110, setCode: null, copyrightYears: [2002] },
  { series: "Expedition", block: "Wizards", totalCards: 165, setCode: null, copyrightYears: [2002], aliases: ["Expédition", "Expedition Base Set"] },
  { series: "Aquapolis", block: "Wizards", totalCards: 147, setCode: null, copyrightYears: [2003] },
  { series: "Skyridge", block: "Wizards", totalCards: 144, setCode: null, copyrightYears: [2003] },

  // === EX ===
  { series: "EX Rubis & Saphir", block: "EX", totalCards: 109, setCode: null, copyrightYears: [2003], aliases: ["Rubis & Saphir", "Rubis et Saphir", "EX Rubis et Saphir"] },
  { series: "EX Tempête de Sable", block: "EX", totalCards: 100, setCode: null, copyrightYears: [2003], aliases: ["Tempête de Sable"] },
  { series: "EX Dragon", block: "EX", totalCards: 97, setCode: null, copyrightYears: [2003, 2004], aliases: ["Dragon"] },
  { series: "EX Team Magma vs Team Aqua", block: "EX", totalCards: 95, setCode: null, copyrightYears: [2004], aliases: ["Team Magma vs Team Aqua"] },
  { series: "EX Légendes Oubliées", block: "EX", totalCards: 101, setCode: null, copyrightYears: [2004], aliases: ["Légendes Oubliées"] },
  { series: "EX Rouge Feu & Vert Feuille", block: "EX", totalCards: 112, setCode: null, copyrightYears: [2004], aliases: ["Rouge Feu & Vert Feuille", "Rouge Feu et Vert Feuille", "EX Rouge Feu et Vert Feuille"] },
  { series: "EX Team Rocket Returns", block: "EX", totalCards: 109, setCode: null, copyrightYears: [2004], aliases: ["Team Rocket Returns"] },
  { series: "EX Deoxys", block: "EX", totalCards: 107, setCode: null, copyrightYears: [2005], aliases: ["Deoxys"] },
  { series: "EX Émeraude", block: "EX", totalCards: 106, setCode: null, copyrightYears: [2005], aliases: ["Émeraude"] },
  { series: "EX Forces Cachées", block: "EX", totalCards: 115, setCode: null, copyrightYears: [2005], aliases: ["Forces Cachées"] },
  { series: "EX Espèces Delta", block: "EX", totalCards: 113, setCode: null, copyrightYears: [2005, 2006], aliases: ["Espèces Delta"] },
  { series: "EX Créateurs de Légendes", block: "EX", totalCards: 92, setCode: null, copyrightYears: [2006], aliases: ["Créateurs de Légendes"] },
  { series: "EX Fantômes Holon", block: "EX", totalCards: 110, setCode: null, copyrightYears: [2006], aliases: ["Fantômes Holon"] },
  { series: "EX Gardiens de Cristal", block: "EX", totalCards: 100, setCode: null, copyrightYears: [2006], aliases: ["Gardiens de Cristal"] },
  { series: "EX Île des Dragons", block: "EX", totalCards: 101, setCode: null, copyrightYears: [2006, 2007], aliases: ["Île des Dragons", "Ile des Dragons"] },
  { series: "EX Gardiens du Pouvoir", block: "EX", totalCards: 108, setCode: null, copyrightYears: [2007], aliases: ["Gardiens du Pouvoir"] },

  // === DIAMANT ET PERLE ===
  { series: "Diamant & Perle", block: "Diamant et Perle", totalCards: 130, setCode: null, copyrightYears: [2007], aliases: ["Diamant et Perle"] },
  { series: "Trésors Mystérieux", block: "Diamant et Perle", totalCards: 123, setCode: null, copyrightYears: [2007, 2008], aliases: ["DP Trésors Mystérieux"] },
  { series: "Merveilles Secrètes", block: "Diamant et Perle", totalCards: 132, setCode: null, copyrightYears: [2007, 2008], aliases: ["DP Merveilles Secrètes"] },
  { series: "Duels au Sommet", block: "Diamant et Perle", totalCards: 106, setCode: null, copyrightYears: [2008], aliases: ["DP Duels au Sommet"] },
  { series: "Aube Majestueuse", block: "Diamant et Perle", totalCards: 100, setCode: null, copyrightYears: [2008], aliases: ["DP Aube Majestueuse"] },
  { series: "Éveil des Légendes", block: "Diamant et Perle", totalCards: 146, setCode: null, copyrightYears: [2008, 2009], aliases: ["DP Éveil des Légendes"] },
  { series: "Tempête", block: "Diamant et Perle", totalCards: 100, setCode: null, copyrightYears: [2008, 2009], aliases: ["DP Tempête"] },

  // === PLATINE ===
  { series: "Platine", block: "Platine", totalCards: 127, setCode: null, copyrightYears: [2009] },
  { series: "Rivaux Émergeants", block: "Platine", totalCards: 111, setCode: null, copyrightYears: [2009], aliases: ["Rivaux Émergents", "Platine Rivaux Émergeants"] },
  { series: "Vainqueurs Suprêmes", block: "Platine", totalCards: 147, setCode: null, copyrightYears: [2009, 2010], aliases: ["Platine Vainqueurs Suprêmes"] },
  { series: "Arceus", block: "Platine", totalCards: 99, setCode: null, copyrightYears: [2009, 2010], aliases: ["Platine Arceus"] },

  // === HEARTGOLD SOULSILVER ===
  { series: "HeartGold SoulSilver", block: "HeartGold SoulSilver", totalCards: 123, setCode: null, copyrightYears: [2010], aliases: ["HeartGold & SoulSilver", "HGSS"] },
  { series: "Déchaînement", block: "HeartGold SoulSilver", totalCards: 95, setCode: null, copyrightYears: [2010], aliases: ["HGSS Déchaînement"] },
  { series: "Indomptable", block: "HeartGold SoulSilver", totalCards: 90, setCode: null, copyrightYears: [2010], aliases: ["HGSS Indomptable"] },
  { series: "Triomphe", block: "HeartGold SoulSilver", totalCards: 102, setCode: null, copyrightYears: [2010, 2011], aliases: ["HGSS Triomphe"] },
  { series: "L'Appel des Légendes", block: "HeartGold SoulSilver", totalCards: 95, setCode: null, copyrightYears: [2011], aliases: ["Appel des Légendes"] },

  // === NOIR ET BLANC ===
  { series: "Noir & Blanc", block: "Noir et Blanc", totalCards: 114, setCode: null, copyrightYears: [2011], aliases: ["Noir et Blanc"] },
  { series: "Pouvoirs Émergents", block: "Noir et Blanc", totalCards: 98, setCode: null, copyrightYears: [2011], aliases: ["NB Pouvoirs Émergents"] },
  { series: "Nobles Victoires", block: "Noir et Blanc", totalCards: 101, setCode: null, copyrightYears: [2011, 2012], aliases: ["NB Nobles Victoires"] },
  { series: "Destinées Futures", block: "Noir et Blanc", totalCards: 99, setCode: null, copyrightYears: [2012], aliases: ["NB Destinées Futures"] },
  { series: "Explorateurs Obscurs", block: "Noir et Blanc", totalCards: 108, setCode: null, copyrightYears: [2012], aliases: ["NB Explorateurs Obscurs"] },
  { series: "Dragons Exaltés", block: "Noir et Blanc", totalCards: 124, setCode: null, copyrightYears: [2012], aliases: ["NB Dragons Exaltés"] },
  { series: "Coffre des Dragons", block: "Noir et Blanc", totalCards: 20, setCode: null, copyrightYears: [2012], aliases: ["NB Coffre des Dragons"] },
  { series: "Frontières Franchies", block: "Noir et Blanc", totalCards: 149, setCode: null, copyrightYears: [2012, 2013], aliases: ["NB Frontières Franchies"] },
  { series: "Tempête Plasma", block: "Noir et Blanc", totalCards: 135, setCode: null, copyrightYears: [2013], aliases: ["NB Tempête Plasma"] },
  { series: "Glaciation Plasma", block: "Noir et Blanc", totalCards: 116, setCode: null, copyrightYears: [2013], aliases: ["NB Glaciation Plasma"] },
  { series: "Explosion Plasma", block: "Noir et Blanc", totalCards: 101, setCode: null, copyrightYears: [2013], aliases: ["NB Explosion Plasma"] },
  { series: "Trésors Légendaires", block: "Noir et Blanc", totalCards: 113, setCode: null, copyrightYears: [2013], aliases: ["NB Trésors Légendaires"] },

  // === XY ===
  { series: "Bienvenue à Kalos", block: "XY", totalCards: 39, setCode: null, copyrightYears: [2013], aliases: ["XY Bienvenue à Kalos"] },
  { series: "XY", block: "XY", totalCards: 146, setCode: null, copyrightYears: [2014], aliases: ["XY Set de Base", "XY Base"] },
  { series: "Étincelles", block: "XY", totalCards: 106, setCode: null, copyrightYears: [2014], aliases: ["XY Étincelles"] },
  { series: "Poings Furieux", block: "XY", totalCards: 111, setCode: null, copyrightYears: [2014], aliases: ["XY Poings Furieux"] },
  { series: "Vigueur Spectrale", block: "XY", totalCards: 119, setCode: null, copyrightYears: [2014], aliases: ["XY Vigueur Spectrale"] },
  { series: "Primo-Choc", block: "XY", totalCards: 160, setCode: null, copyrightYears: [2015], aliases: ["XY Primo-Choc", "Primo Choc"] },
  { series: "Double Danger", block: "XY", totalCards: 34, setCode: null, copyrightYears: [2015], aliases: ["XY Double Danger"] },
  { series: "Ciel Rugissant", block: "XY", totalCards: 108, setCode: null, copyrightYears: [2015], aliases: ["XY Ciel Rugissant"] },
  { series: "Origines Antiques", block: "XY", totalCards: 98, setCode: null, copyrightYears: [2015], aliases: ["XY Origines Antiques"] },
  { series: "Impulsion Turbo", block: "XY", totalCards: 162, setCode: null, copyrightYears: [2015], aliases: ["XY Impulsion Turbo"] },
  { series: "Rupture Turbo", block: "XY", totalCards: 122, setCode: null, copyrightYears: [2016], aliases: ["XY Rupture Turbo"] },
  { series: "Générations", block: "XY", totalCards: 83, setCode: null, copyrightYears: [2016], aliases: ["XY Générations"] },
  { series: "Impact des Destins", block: "XY", totalCards: 124, setCode: null, copyrightYears: [2016], aliases: ["XY Impact des Destins"] },
  { series: "Offensive Vapeur", block: "XY", totalCards: 114, setCode: null, copyrightYears: [2016], aliases: ["XY Offensive Vapeur"] },
  { series: "Évolutions", block: "XY", totalCards: 108, setCode: null, copyrightYears: [2016], aliases: ["XY Évolutions"] },

  // === SOLEIL ET LUNE ===
  { series: "Soleil et Lune", block: "Soleil et Lune", totalCards: 149, setCode: "SUM", copyrightYears: [2017], extraCodes: ["SL01"], aliases: ["Soleil & Lune"] },
  { series: "Gardiens Ascendants", block: "Soleil et Lune", totalCards: 145, setCode: "GRI", copyrightYears: [2017], extraCodes: ["SL02"] },
  { series: "Ombres Ardentes", block: "Soleil et Lune", totalCards: 147, setCode: "BUS", copyrightYears: [2017], extraCodes: ["SL03"] },
  { series: "Légendes Brillantes", block: "Soleil et Lune", totalCards: 73, setCode: "SLG", copyrightYears: [2017], extraCodes: ["SL3.5"] },
  { series: "Invasion Carmin", block: "Soleil et Lune", totalCards: 111, setCode: "CIN", copyrightYears: [2017], extraCodes: ["SL04"] },
  { series: "Ultra-Prisme", block: "Soleil et Lune", totalCards: 156, setCode: "UPR", copyrightYears: [2018], extraCodes: ["SL05"], aliases: ["Ultra Prisme"] },
  { series: "Lumière Interdite", block: "Soleil et Lune", totalCards: 131, setCode: "FLI", copyrightYears: [2018], extraCodes: ["SL06"] },
  { series: "Tempête Céleste", block: "Soleil et Lune", totalCards: 168, setCode: "CES", copyrightYears: [2018], extraCodes: ["SL07"] },
  { series: "Majesté des Dragons", block: "Soleil et Lune", totalCards: 70, setCode: "DRM", copyrightYears: [2018], extraCodes: ["SL7.5"] },
  { series: "Tonnerre Perdu", block: "Soleil et Lune", totalCards: 214, setCode: "LOT", copyrightYears: [2018], extraCodes: ["SL08"] },
  { series: "Duo de Choc", block: "Soleil et Lune", totalCards: 181, setCode: "TEU", copyrightYears: [2019], extraCodes: ["SL09"] },
  { series: "Détective Pikachu", block: "Soleil et Lune", totalCards: 18, setCode: "DET", copyrightYears: [2019] },
  { series: "Alliance Infaillible", block: "Soleil et Lune", totalCards: 214, setCode: "UNB", copyrightYears: [2019], extraCodes: ["SL10"] },
  { series: "Harmonie des Esprits", block: "Soleil et Lune", totalCards: 236, setCode: "UNM", copyrightYears: [2019], extraCodes: ["SL11"] },
  { series: "Destinées Occultes", block: "Soleil et Lune", totalCards: 68, setCode: "HIF", copyrightYears: [2019], extraCodes: ["SL11.5"] },
  { series: "Éclipse Cosmique", block: "Soleil et Lune", totalCards: 236, setCode: "CEC", copyrightYears: [2019], extraCodes: ["SL12"] },

  // === ÉPÉE ET BOUCLIER ===
  { series: "Épée et Bouclier", block: "Épée et Bouclier", totalCards: 202, setCode: "SSH", copyrightYears: [2020], extraCodes: ["SWSH01", "EB01"], aliases: ["Épée & Bouclier"] },
  { series: "Clash des Rebelles", block: "Épée et Bouclier", totalCards: 192, setCode: "RCL", copyrightYears: [2020], extraCodes: ["SWSH02", "EB02"] },
  { series: "Ténèbres Embrasées", block: "Épée et Bouclier", totalCards: 189, setCode: "DAA", copyrightYears: [2020], extraCodes: ["SWSH03", "EB03"] },
  { series: "La Voie du Maître", block: "Épée et Bouclier", totalCards: 73, setCode: "CPA", copyrightYears: [2020], extraCodes: ["SWSH3.5", "EB3.5"], aliases: ["Voie du Maître"] },
  { series: "Voltage Éclatant", block: "Épée et Bouclier", totalCards: 185, setCode: "VIV", copyrightYears: [2020], extraCodes: ["SWSH04", "EB04"] },
  { series: "Destinées Radieuses", block: "Épée et Bouclier", totalCards: 72, setCode: "SHF", copyrightYears: [2021], extraCodes: ["SWSH4.5", "EB4.5"] },
  { series: "Styles de Combat", block: "Épée et Bouclier", totalCards: 163, setCode: "BST", copyrightYears: [2021], extraCodes: ["SWSH05", "EB05"] },
  { series: "Règne de Glace", block: "Épée et Bouclier", totalCards: 198, setCode: "CRE", copyrightYears: [2021], extraCodes: ["SWSH06", "EB06"] },
  { series: "Évolutions Célestes", block: "Épée et Bouclier", totalCards: 203, setCode: "EVS", copyrightYears: [2021], extraCodes: ["SWSH07", "EB07"] },
  { series: "Célébrations", block: "Épée et Bouclier", totalCards: 25, setCode: "CEL", copyrightYears: [2021] },
  { series: "Poing de Fusion", block: "Épée et Bouclier", totalCards: 264, setCode: "FST", copyrightYears: [2021], extraCodes: ["SWSH08", "EB08"] },
  { series: "Stars Étincelantes", block: "Épée et Bouclier", totalCards: 172, setCode: "BRS", copyrightYears: [2022], extraCodes: ["SWSH09", "EB09"] },
  { series: "Astres Radieux", block: "Épée et Bouclier", totalCards: 189, setCode: "ASR", copyrightYears: [2022], extraCodes: ["SWSH10", "EB10"] },
  { series: "Pokémon GO", block: "Épée et Bouclier", totalCards: 78, setCode: "PGO", copyrightYears: [2022], extraCodes: ["EB10.5"] },
  { series: "Origine Perdue", block: "Épée et Bouclier", totalCards: 196, setCode: "LOR", copyrightYears: [2022], extraCodes: ["SWSH11", "EB11"] },
  { series: "Tempête Argentée", block: "Épée et Bouclier", totalCards: 195, setCode: "SIT", copyrightYears: [2022], extraCodes: ["SWSH12", "EB12"] },
  { series: "Zénith Suprême", block: "Épée et Bouclier", totalCards: 159, setCode: "CRZ", copyrightYears: [2023], extraCodes: ["SWSH12.5", "EB12.5"] },

  // === ÉCARLATE ET VIOLET ===
  { series: "Écarlate et Violet", block: "Écarlate et Violet", totalCards: 198, setCode: "SVI", copyrightYears: [2023], extraCodes: ["SV01", "EV01"], aliases: ["Écarlate & Violet"] },
  { series: "Évolutions à Paldea", block: "Écarlate et Violet", totalCards: 193, setCode: "PAL", copyrightYears: [2023], extraCodes: ["SV02", "EV02"] },
  { series: "Flammes Obsidiennes", block: "Écarlate et Violet", totalCards: 197, setCode: "OBF", copyrightYears: [2023], extraCodes: ["SV03", "EV03"] },
  { series: "151", block: "Écarlate et Violet", totalCards: 165, setCode: "MEW", copyrightYears: [2023], extraCodes: ["SV3.5", "EV3.5"], aliases: ["Pokémon 151", "EV 151", "Écarlate et Violet 151"] },
  { series: "Faille Paradoxe", block: "Écarlate et Violet", totalCards: 182, setCode: "PAR", copyrightYears: [2023], extraCodes: ["SV04", "EV04"] },
  { series: "Destinées de Paldea", block: "Écarlate et Violet", totalCards: 91, setCode: "PAF", copyrightYears: [2024], extraCodes: ["SV4.5", "EV4.5"] },
  { series: "Forces Temporelles", block: "Écarlate et Violet", totalCards: 162, setCode: "TEF", copyrightYears: [2024], extraCodes: ["SV05", "EV05"] },
  { series: "Mascarade Crépusculaire", block: "Écarlate et Violet", totalCards: 167, setCode: "TWM", copyrightYears: [2024], extraCodes: ["SV06", "EV06"] },
  { series: "Fable Nébuleuse", block: "Écarlate et Violet", totalCards: 64, setCode: "SFA", copyrightYears: [2024], extraCodes: ["SV6.5", "EV6.5"] },
  { series: "Couronne Stellaire", block: "Écarlate et Violet", totalCards: 142, setCode: "SCR", copyrightYears: [2024], extraCodes: ["SV07", "EV07"] },
  { series: "Étincelles Déferlantes", block: "Écarlate et Violet", totalCards: 191, setCode: "SSP", copyrightYears: [2024], extraCodes: ["SV08", "EV08"] },
  { series: "Évolutions Prismatiques", block: "Écarlate et Violet", totalCards: 131, setCode: "PRE", copyrightYears: [2025], extraCodes: ["SV8.5", "EV8.5"] },
  { series: "Aventures Ensemble", block: "Écarlate et Violet", totalCards: 159, setCode: "JTG", copyrightYears: [2025], extraCodes: ["SV09", "EV09"] },
  { series: "Rivalités Destinées", block: "Écarlate et Violet", totalCards: 182, setCode: "DRI", copyrightYears: [2025], extraCodes: ["SV10", "EV10"] },
  { series: "Foudre Noire", block: "Écarlate et Violet", totalCards: 86, setCode: "BLK", copyrightYears: [2025] },
  { series: "Flamme Blanche", block: "Écarlate et Violet", totalCards: 86, setCode: "WHT", copyrightYears: [2025] },

  // === MÉGA-ÉVOLUTION ===
  { series: "Méga-Évolution", block: "Méga-Évolution", totalCards: 132, setCode: "MEG", copyrightYears: [2025], extraCodes: ["ME01"], aliases: ["Méga Évolution", "Mega Evolution"] },
  { series: "Flammes Fantasmagoriques", block: "Méga-Évolution", totalCards: 94, setCode: "PFL", copyrightYears: [2025], extraCodes: ["ME02"] },
  { series: "Héros Transcendants", block: "Méga-Évolution", totalCards: 217, setCode: "ASC", copyrightYears: [2026], extraCodes: ["ME2.5"] },
  { series: "Équilibre Parfait", block: "Méga-Évolution", totalCards: 88, setCode: "POR", copyrightYears: [2026], extraCodes: ["ME03"] },

  // === PROMO ===
  { series: "Promo Wizards", block: "Promo", totalCards: 53, setCode: null, copyrightYears: [1999, 2000, 2001, 2002, 2003], aliases: ["Wizards Black Star Promos"] },
  { series: "Promo Nintendo", block: "Promo", totalCards: 40, setCode: null, copyrightYears: [2003, 2004, 2005, 2006], aliases: ["Nintendo Black Star Promos", "Promo EX"] },
  { series: "Promo Diamant et Perle", block: "Promo", totalCards: 56, setCode: null, copyrightYears: [2007, 2008, 2009], aliases: ["Promo DP", "DP Black Star Promos"] },
  { series: "Promo HGSS", block: "Promo", totalCards: 25, setCode: null, copyrightYears: [2010, 2011], aliases: ["Promo HeartGold SoulSilver", "HGSS Black Star Promos"] },
  { series: "Promo Noir et Blanc", block: "Promo", totalCards: 101, setCode: null, copyrightYears: [2011, 2012, 2013], aliases: ["Promo Noir & Blanc", "Promo NB", "BW Black Star Promos"] },
  { series: "Promo XY", block: "Promo", totalCards: 211, setCode: null, copyrightYears: [2013, 2014, 2015, 2016], aliases: ["XY Black Star Promos"] },
  { series: "Promo Soleil et Lune", block: "Promo", totalCards: 248, setCode: "SMP", copyrightYears: [2017, 2018, 2019], aliases: ["Promo SL", "SM Black Star Promos"] },
  { series: "Promo Épée et Bouclier", block: "Promo", totalCards: 307, setCode: "SWSH", copyrightYears: [2020, 2021, 2022, 2023], aliases: ["Promo EB", "SWSH Black Star Promos"] },
  { series: "Promo Écarlate et Violet", block: "Promo", totalCards: 200, setCode: "SVP", copyrightYears: [2023, 2024, 2025], aliases: ["Promo EV", "SVP Black Star Promos"] },
  { series: "Promo Méga-Évolution", block: "Promo", totalCards: 50, setCode: "MEP", copyrightYears: [2025, 2026], aliases: ["Promo ME"] },
  { series: "Promo McDonald's", block: "Promo", totalCards: 15, setCode: null, copyrightYears: [2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2021, 2022, 2023, 2024, 2025], aliases: ["Collection McDonald's", "McDonald's"] },
];

export const OFFICIAL_POKEMON_SERIES: string[] = Array.from(
  new Set(SERIES_CATALOG.map((entry) => entry.series))
);

export const OFFICIAL_POKEMON_BLOCKS_LIST: string[] = [...OFFICIAL_POKEMON_BLOCKS];

const SET_BY_NORMALIZED_NAME = new Map<string, SeriesCatalogEntry>();
const SET_BY_CODE = new Map<string, SeriesCatalogEntry>();

for (const entry of SERIES_CATALOG) {
  SET_BY_NORMALIZED_NAME.set(normalizeKey(entry.series), entry);
  if (entry.aliases) {
    for (const alias of entry.aliases) {
      SET_BY_NORMALIZED_NAME.set(normalizeKey(alias), entry);
    }
  }

  const allCodes = [
    ...(entry.setCode ? [entry.setCode] : []),
    ...(entry.extraCodes ?? []),
  ];
  for (const code of allCodes) {
    SET_BY_CODE.set(code.toUpperCase(), entry);
  }
}

const PROMO_PREFIX_RULES: ReadonlyArray<{ pattern: RegExp; series: string }> = [
  { pattern: /\bSWSH\d{2,3}\b/i, series: "Promo Épée et Bouclier" },
  { pattern: /\bSVP\s*\d{2,3}\b/i, series: "Promo Écarlate et Violet" },
  { pattern: /\bMEP\s*\d{2,3}\b/i, series: "Promo Méga-Évolution" },
  { pattern: /\bSM\d{2,3}\b/i, series: "Promo Soleil et Lune" },
  { pattern: /\bXY\d{2,3}\b/i, series: "Promo XY" },
  { pattern: /\bBW\d{2,3}\b/i, series: "Promo Noir et Blanc" },
  { pattern: /\bHGSS\d{2,3}\b/i, series: "Promo HGSS" },
  { pattern: /\bDP\d{2,3}\b/i, series: "Promo Diamant et Perle" },
];

/**
 * Extracts the numeric denominator `/YYY` from `cardNumber` (including secret rares like `215/197` -> `197`),
 * falling back to `rawBottomText` if needed. Ignores alphabetic subset denominators like `TG05/TG30`.
 */
export function extractNumericDenominator(
  cardNumber: string,
  rawBottomText = ""
): number | null {
  const direct = cardNumber.trim().match(/^\d+\s*\/\s*(\d+)$/);
  if (direct) {
    const parsed = Number.parseInt(direct[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }

  const fromBottom = rawBottomText.match(/(?:^|[^A-Za-z0-9])\d{1,3}\s*\/\s*(\d{2,3})(?:$|[^A-Za-z0-9])/);
  if (fromBottom) {
    const parsed = Number.parseInt(fromBottom[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }

  return null;
}

/**
 * Extracts the latest valid Pokémon TCG copyright year (1999–2029) from `rawBottomText`.
 * Ignores base trademark years like `1995`, `1996`, `1998` printed on Wizards cards.
 */
export function extractCopyrightYear(rawBottomText: string): number | null {
  const matches = rawBottomText.match(/\b(1999|20[0-2]\d)\b/g);
  if (!matches || matches.length === 0) return null;

  let latestYear: number | null = null;
  for (const m of matches) {
    const year = Number.parseInt(m, 10);
    if (year >= 1999 && year <= 2029) {
      if (latestYear === null || year > latestYear) {
        latestYear = year;
      }
    }
  }
  return latestYear;
}

/**
 * Finds a deterministic match from an explicit printed 3-letter set code (e.g. `OBF`, `SIT`, `PRE`, `JTG`, `DRI`)
 * or a numbered promo prefix (e.g. `SWSH039`, `SVP044`).
 */
export function findCatalogEntryByCode(
  rawBottomText: string,
  cardNumber: string
): SeriesCatalogEntry | null {
  const combined = `${rawBottomText} ${cardNumber}`;

  for (const rule of PROMO_PREFIX_RULES) {
    if (rule.pattern.test(combined)) {
      const promoEntry = SET_BY_NORMALIZED_NAME.get(normalizeKey(rule.series));
      if (promoEntry) return promoEntry;
    }
  }

  const tokens = combined.toUpperCase().match(/\b[A-Z]{2,4}\d{0,2}(?:\.5)?\b/g);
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
 * Deterministically verifies and corrects Gemini's `series` & `block` against `SERIES_CATALOG`:
 * 1. Explicit official `setCode` (e.g. `OBF`, `SIT`, `PRE`, `JTG`, `DRI`) or promo prefix -> forces exact `series` + `block`.
 * 2. Cross-checks numeric denominator (`/YYY`, supporting secret rares like `215/197`) and `copyrightYear` against `SERIES_CATALOG`:
 *    - If Gemini's chosen series disagrees on `totalCards` (or disagrees on `copyrightYear` while another set matches both `totalCards` + `copyrightYear`),
 *      automatically corrects to the matching catalog entry.
 * 3. Always enforces the exact official `block` belonging to the final `series`.
 */
export function validateAndCorrectOfficialSet(
  rawSeries: string,
  rawBlock: string,
  cardNumber: string,
  rawBottomText: string
): SetValidationResult {
  const cleanSeries = rawSeries.trim();
  const cleanBlock = rawBlock.trim();
  const denominator = extractNumericDenominator(cardNumber, rawBottomText);
  const copyrightYear = extractCopyrightYear(rawBottomText);

  const chosenSet = SET_BY_NORMALIZED_NAME.get(normalizeKey(cleanSeries)) ?? null;

  // 1. Explicit 3-letter setCode or numbered promo prefix wins immediately
  const codeMatch = findCatalogEntryByCode(rawBottomText, cardNumber);
  if (codeMatch) {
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
          ? `Forcé via code d'extension officiel (${codeMatch.setCode ?? codeMatch.series})`
          : undefined,
    };
  }

  // 2. Numeric denominator cross-check against SERIES_CATALOG (excluding Promo sets)
  if (denominator !== null) {
    const totalMatches = SERIES_CATALOG.filter(
      (entry) => entry.block !== "Promo" && entry.totalCards === denominator
    );

    const chosenMatchesTotal =
      chosenSet !== null && chosenSet.totalCards === denominator;
    const chosenMatchesYear =
      chosenSet !== null &&
      (copyrightYear === null || chosenSet.copyrightYears.includes(copyrightYear));

    // If Gemini's chosen set matches BOTH denominator and copyright year -> keep it & enforce official block
    if (chosenSet && chosenMatchesTotal && chosenMatchesYear) {
      const blockChanged =
        normalizeKey(cleanBlock) !== normalizeKey(chosenSet.block);
      const seriesChanged = cleanSeries !== chosenSet.series;
      return {
        series: chosenSet.series,
        block: chosenSet.block,
        wasCorrected: blockChanged || seriesChanged,
        correctionReason: blockChanged
          ? `Bloc forcé automatiquement : "${cleanBlock}" -> "${chosenSet.block}" pour "${chosenSet.series}"`
          : undefined,
      };
    }

    // Chosen set is inconsistent on totalCards OR copyrightYear -> find exact catalog match
    if (totalMatches.length > 0) {
      if (copyrightYear !== null) {
        const totalAndYearMatches = totalMatches.filter((entry) =>
          entry.copyrightYears.includes(copyrightYear)
        );
        if (totalAndYearMatches.length === 1) {
          const exact = totalAndYearMatches[0];
          return {
            series: exact.series,
            block: exact.block,
            wasCorrected: true,
            correctionReason: `Corrigé automatiquement via dénominateur /${denominator} + copyright ©${copyrightYear} : "${cleanSeries}" -> "${exact.series}" (${exact.block})`,
          };
        }
        if (totalAndYearMatches.length > 1) {
          const sameBlock = totalAndYearMatches.filter(
            (entry) => normalizeKey(entry.block) === normalizeKey(cleanBlock)
          );
          const best = sameBlock.length === 1 ? sameBlock[0] : totalAndYearMatches[0];
          return {
            series: best.series,
            block: best.block,
            wasCorrected: true,
            correctionReason: `Corrigé via dénominateur /${denominator} + copyright ©${copyrightYear} : "${cleanSeries}" -> "${best.series}" (${best.block})`,
          };
        }
      }

      // If no copyright year matched (or none read), auto-correct when denominator is globally unique (or unique within Gemini's block)
      if (!chosenMatchesTotal) {
        if (totalMatches.length === 1) {
          const unique = totalMatches[0];
          return {
            series: unique.series,
            block: unique.block,
            wasCorrected: true,
            correctionReason: `Corrigé via dénominateur unique /${denominator} : "${cleanSeries}" -> "${unique.series}" (${unique.block})`,
          };
        }

        const sameBlockMatches = totalMatches.filter(
          (entry) => normalizeKey(entry.block) === normalizeKey(cleanBlock)
        );
        if (sameBlockMatches.length === 1) {
          const best = sameBlockMatches[0];
          return {
            series: best.series,
            block: best.block,
            wasCorrected: true,
            correctionReason: `Corrigé via dénominateur /${denominator} dans le bloc ${best.block} : "${cleanSeries}" -> "${best.series}"`,
          };
        }
      }
    }
  }

  // 3. Always enforce the official block for any recognized series
  if (chosenSet) {
    const blockChanged =
      normalizeKey(cleanBlock) !== normalizeKey(chosenSet.block);
    const seriesChanged = cleanSeries !== chosenSet.series;
    return {
      series: chosenSet.series,
      block: chosenSet.block,
      wasCorrected: blockChanged || seriesChanged,
      correctionReason: blockChanged
        ? `Bloc forcé automatiquement : "${cleanBlock}" -> "${chosenSet.block}" pour "${chosenSet.series}"`
        : undefined,
    };
  }

  return {
    series: cleanSeries,
    block: cleanBlock,
    wasCorrected: false,
  };
}
