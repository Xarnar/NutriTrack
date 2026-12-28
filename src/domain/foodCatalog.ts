import type { MealType } from "./types.ts";

export interface FoodCatalogItem {
  id: string;
  name: string;
  servingLabel: string;
  defaultMealType: MealType;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export const FOOD_CATALOG_NOTICE =
  "Valores aproximados por porción estándar para seguimiento personal; no constituyen consejo médico.";

/**
 * Catálogo local curado de alimentos cotidianos en español.
 * Pensado para autocompletar registros rápidos en 1 toque y permitir ajuste manual.
 */
export const FOOD_CATALOG: readonly FoodCatalogItem[] = [
  {
    id: "huevo-entero",
    name: "Huevo entero",
    servingLabel: "2 unidades (100 g)",
    defaultMealType: "breakfast",
    kcal: 143,
    protein_g: 12.6,
    carbs_g: 0.7,
    fat_g: 9.5,
  },
  {
    id: "claras-huevo",
    name: "Claras de huevo",
    servingLabel: "4 unidades (130 g)",
    defaultMealType: "breakfast",
    kcal: 68,
    protein_g: 14.2,
    carbs_g: 1,
    fat_g: 0.2,
  },
  {
    id: "pechuga-pollo",
    name: "Pechuga de pollo a la plancha",
    servingLabel: "150 g cocida",
    defaultMealType: "lunch",
    kcal: 248,
    protein_g: 46.5,
    carbs_g: 0,
    fat_g: 5.4,
  },
  {
    id: "muslo-pollo",
    name: "Muslo de pollo sin piel",
    servingLabel: "150 g cocido",
    defaultMealType: "lunch",
    kcal: 268,
    protein_g: 37.5,
    carbs_g: 0,
    fat_g: 12,
  },
  {
    id: "carne-molida-magra",
    name: "Carne molida magra (90/10)",
    servingLabel: "150 g cocida",
    defaultMealType: "lunch",
    kcal: 264,
    protein_g: 39,
    carbs_g: 0,
    fat_g: 11.4,
  },
  {
    id: "bistec-res",
    name: "Bistec de res magro",
    servingLabel: "150 g cocido",
    defaultMealType: "lunch",
    kcal: 279,
    protein_g: 42,
    carbs_g: 0,
    fat_g: 11.2,
  },
  {
    id: "lomo-cerdo",
    name: "Lomo de cerdo a la plancha",
    servingLabel: "150 g cocido",
    defaultMealType: "dinner",
    kcal: 245,
    protein_g: 40.5,
    carbs_g: 0,
    fat_g: 8.1,
  },
  {
    id: "atun-agua",
    name: "Atún en agua (escurrido)",
    servingLabel: "1 lata (120 g)",
    defaultMealType: "lunch",
    kcal: 139,
    protein_g: 30.6,
    carbs_g: 0,
    fat_g: 1,
  },
  {
    id: "salmon-plancha",
    name: "Salmón a la plancha",
    servingLabel: "150 g cocido",
    defaultMealType: "dinner",
    kcal: 309,
    protein_g: 33,
    carbs_g: 0,
    fat_g: 18.8,
  },
  {
    id: "tilapia-plancha",
    name: "Filete de tilapia",
    servingLabel: "150 g cocido",
    defaultMealType: "dinner",
    kcal: 192,
    protein_g: 39,
    carbs_g: 0,
    fat_g: 4,
  },
  {
    id: "arroz-cocido",
    name: "Arroz blanco cocido",
    servingLabel: "1 taza (160 g)",
    defaultMealType: "lunch",
    kcal: 208,
    protein_g: 4.3,
    carbs_g: 45,
    fat_g: 0.4,
  },
  {
    id: "arroz-integral",
    name: "Arroz integral cocido",
    servingLabel: "1 taza (160 g)",
    defaultMealType: "lunch",
    kcal: 197,
    protein_g: 4.5,
    carbs_g: 41.2,
    fat_g: 1.5,
  },
  {
    id: "avena-hojuelas",
    name: "Avena en hojuelas",
    servingLabel: "1/2 taza seca (50 g)",
    defaultMealType: "breakfast",
    kcal: 194,
    protein_g: 6.8,
    carbs_g: 33.4,
    fat_g: 3.4,
  },
  {
    id: "pasta-cocida",
    name: "Pasta cocida",
    servingLabel: "1 taza (140 g)",
    defaultMealType: "lunch",
    kcal: 221,
    protein_g: 8.1,
    carbs_g: 43.2,
    fat_g: 1.3,
  },
  {
    id: "pan-integral",
    name: "Pan integral de molde",
    servingLabel: "2 rebanadas (60 g)",
    defaultMealType: "breakfast",
    kcal: 152,
    protein_g: 7.4,
    carbs_g: 26,
    fat_g: 2.2,
  },
  {
    id: "tortilla-maiz",
    name: "Tortillas de maíz",
    servingLabel: "3 unidades (90 g)",
    defaultMealType: "lunch",
    kcal: 196,
    protein_g: 5.1,
    carbs_g: 40.5,
    fat_g: 2.5,
  },
  {
    id: "arepa-maiz",
    name: "Arepa de maíz mediana",
    servingLabel: "1 unidad (100 g)",
    defaultMealType: "breakfast",
    kcal: 215,
    protein_g: 4.5,
    carbs_g: 44,
    fat_g: 1.8,
  },
  {
    id: "papa-cocida",
    name: "Papa cocida",
    servingLabel: "1 mediana (150 g)",
    defaultMealType: "lunch",
    kcal: 130,
    protein_g: 2.8,
    carbs_g: 30,
    fat_g: 0.2,
  },
  {
    id: "camote-cocido",
    name: "Camote / batata cocida",
    servingLabel: "1 mediana (150 g)",
    defaultMealType: "lunch",
    kcal: 135,
    protein_g: 2.4,
    carbs_g: 31,
    fat_g: 0.2,
  },
  {
    id: "quinoa-cocida",
    name: "Quinoa cocida",
    servingLabel: "1 taza (185 g)",
    defaultMealType: "lunch",
    kcal: 222,
    protein_g: 8.1,
    carbs_g: 39.4,
    fat_g: 3.6,
  },
  {
    id: "platano-maduro",
    name: "Plátano / banano",
    servingLabel: "1 mediano (120 g)",
    defaultMealType: "snack",
    kcal: 107,
    protein_g: 1.3,
    carbs_g: 27.4,
    fat_g: 0.4,
  },
  {
    id: "manzana",
    name: "Manzana",
    servingLabel: "1 mediana (180 g)",
    defaultMealType: "snack",
    kcal: 94,
    protein_g: 0.5,
    carbs_g: 25,
    fat_g: 0.3,
  },
  {
    id: "naranja",
    name: "Naranja",
    servingLabel: "1 mediana (150 g)",
    defaultMealType: "snack",
    kcal: 71,
    protein_g: 1.4,
    carbs_g: 17.6,
    fat_g: 0.2,
  },
  {
    id: "fresas",
    name: "Fresas frescas",
    servingLabel: "1 taza (150 g)",
    defaultMealType: "snack",
    kcal: 48,
    protein_g: 1,
    carbs_g: 11.5,
    fat_g: 0.4,
  },
  {
    id: "papaya",
    name: "Papaya picada",
    servingLabel: "1 taza (145 g)",
    defaultMealType: "breakfast",
    kcal: 62,
    protein_g: 0.7,
    carbs_g: 15.7,
    fat_g: 0.4,
  },
  {
    id: "leche-entera",
    name: "Leche entera",
    servingLabel: "1 vaso (250 ml)",
    defaultMealType: "breakfast",
    kcal: 153,
    protein_g: 8,
    carbs_g: 12,
    fat_g: 8.1,
  },
  {
    id: "leche-semidescremada",
    name: "Leche semidescremada",
    servingLabel: "1 vaso (250 ml)",
    defaultMealType: "breakfast",
    kcal: 122,
    protein_g: 8.3,
    carbs_g: 12.2,
    fat_g: 4.7,
  },
  {
    id: "yogurt-griego",
    name: "Yogurt griego natural",
    servingLabel: "1 porción (170 g)",
    defaultMealType: "snack",
    kcal: 124,
    protein_g: 15.5,
    carbs_g: 6.8,
    fat_g: 3.6,
  },
  {
    id: "queso-fresco",
    name: "Queso fresco",
    servingLabel: "60 g",
    defaultMealType: "breakfast",
    kcal: 158,
    protein_g: 11.4,
    carbs_g: 2.1,
    fat_g: 11.6,
  },
  {
    id: "queso-cottage",
    name: "Queso cottage / requesón",
    servingLabel: "1/2 taza (115 g)",
    defaultMealType: "snack",
    kcal: 112,
    protein_g: 13.8,
    carbs_g: 3.9,
    fat_g: 4.5,
  },
  {
    id: "frijoles-cocidos",
    name: "Frijoles cocidos",
    servingLabel: "1 taza (170 g)",
    defaultMealType: "lunch",
    kcal: 225,
    protein_g: 15,
    carbs_g: 40.5,
    fat_g: 0.9,
  },
  {
    id: "lentejas-cocidas",
    name: "Lentejas cocidas",
    servingLabel: "1 taza (190 g)",
    defaultMealType: "lunch",
    kcal: 220,
    protein_g: 17.2,
    carbs_g: 38.2,
    fat_g: 0.7,
  },
  {
    id: "garbanzos-cocidos",
    name: "Garbanzos cocidos",
    servingLabel: "1 taza (165 g)",
    defaultMealType: "lunch",
    kcal: 270,
    protein_g: 14.5,
    carbs_g: 45,
    fat_g: 4.2,
  },
  {
    id: "aguacate",
    name: "Aguacate / palta",
    servingLabel: "1/2 unidad (80 g)",
    defaultMealType: "lunch",
    kcal: 128,
    protein_g: 1.6,
    carbs_g: 6.8,
    fat_g: 11.8,
  },
  {
    id: "mantequilla-mani",
    name: "Mantequilla de maní natural",
    servingLabel: "2 cucharadas (32 g)",
    defaultMealType: "snack",
    kcal: 190,
    protein_g: 7.5,
    carbs_g: 6.5,
    fat_g: 16,
  },
  {
    id: "almendras",
    name: "Almendras",
    servingLabel: "1 puñado (30 g)",
    defaultMealType: "snack",
    kcal: 174,
    protein_g: 6.3,
    carbs_g: 6.5,
    fat_g: 15,
  },
  {
    id: "aceite-oliva",
    name: "Aceite de oliva virgen extra",
    servingLabel: "1 cucharada (15 ml)",
    defaultMealType: "lunch",
    kcal: 120,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 13.5,
  },
  {
    id: "brocoli-cocido",
    name: "Brócoli cocido al vapor",
    servingLabel: "1 taza (150 g)",
    defaultMealType: "lunch",
    kcal: 52,
    protein_g: 3.6,
    carbs_g: 10.6,
    fat_g: 0.6,
  },
  {
    id: "espinaca-fresca",
    name: "Espinaca fresca",
    servingLabel: "2 tazas (60 g)",
    defaultMealType: "lunch",
    kcal: 14,
    protein_g: 1.7,
    carbs_g: 2.2,
    fat_g: 0.2,
  },
  {
    id: "ensalada-mixta",
    name: "Ensalada verde con tomate",
    servingLabel: "1 plato (150 g)",
    defaultMealType: "lunch",
    kcal: 34,
    protein_g: 1.8,
    carbs_g: 6.5,
    fat_g: 0.3,
  },
  {
    id: "batido-proteina",
    name: "Batido de proteína whey en agua",
    servingLabel: "1 scoop (30 g)",
    defaultMealType: "snack",
    kcal: 120,
    protein_g: 24,
    carbs_g: 3,
    fat_g: 1.5,
  },
  {
    id: "tofu-firme",
    name: "Tofu firme",
    servingLabel: "150 g",
    defaultMealType: "dinner",
    kcal: 144,
    protein_g: 15.8,
    carbs_g: 3.2,
    fat_g: 8.2,
  },
];

/**
 * Normaliza un texto para búsqueda insensible a tildes, mayúsculas y espacios repetidos.
 */
export function normalizeFoodQuery(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Busca alimentos en el catálogo local sin distinguir tildes ni mayúsculas.
 * Prioriza coincidencias cuyo nombre comienza con la consulta.
 */
export function searchFoodCatalog(
  query: string,
  limit = 8
): readonly FoodCatalogItem[] {
  const safeLimit = Math.max(0, Math.floor(limit));
  if (safeLimit === 0) {
    return [];
  }

  const normalized = normalizeFoodQuery(query);
  if (normalized.length === 0) {
    return FOOD_CATALOG.slice(0, safeLimit);
  }

  const terms = normalized.split(" ");
  const startsWithMatches: FoodCatalogItem[] = [];
  const containsMatches: FoodCatalogItem[] = [];

  for (const item of FOOD_CATALOG) {
    const normalizedName = normalizeFoodQuery(item.name);
    const normalizedServing = normalizeFoodQuery(item.servingLabel);
    const haystack = `${normalizedName} ${normalizedServing}`;

    const matchesAllTerms = terms.every((term) => haystack.includes(term));
    if (!matchesAllTerms) {
      continue;
    }

    if (normalizedName.startsWith(normalized)) {
      startsWithMatches.push(item);
    } else {
      containsMatches.push(item);
    }
  }

  return [...startsWithMatches, ...containsMatches].slice(0, safeLimit);
}
