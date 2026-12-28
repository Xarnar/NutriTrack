import {
  convertQuantity,
  diffCalendarDays,
  normalizeIngredientName,
} from "./pantry.ts";
import type {
  PantryItem,
  Recipe,
  RecipeDifficulty,
  RecipeIngredient,
} from "./types.ts";

export interface MatchRecipesOptions {
  maxPrepMinutes?: number;
  difficulty?: RecipeDifficulty;
  mealPrepOnly?: boolean;
  includeInactive?: boolean;
}

export interface MissingIngredient extends RecipeIngredient {
  available_quantity: number;
  missing_quantity: number;
}

export interface RecipePantryMatch {
  recipe: Recipe;
  available_ingredients: RecipeIngredient[];
  missing_ingredients: MissingIngredient[];
  coverage_percent: number;
  can_cook_now: boolean;
}

export interface SuggestRecipesOptions extends MatchRecipesOptions {
  todayISO?: string;
  cooldownDays?: number;
}

export interface RecipeSuggestion extends RecipePantryMatch {
  score: number;
  days_since_last_cooked: number | null;
  recently_cooked: boolean;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function buildPantryIndex(pantryItems: readonly PantryItem[]): Map<string, PantryItem[]> {
  const index = new Map<string, PantryItem[]>();

  for (const item of pantryItems) {
    if (item.status === "archived" || item.quantity <= 0) {
      continue;
    }
    const key = normalizeIngredientName(item.name);
    const bucket = index.get(key);
    if (bucket) {
      bucket.push(item);
    } else {
      index.set(key, [item]);
    }
  }

  return index;
}

function getAvailableQuantityForIngredient(
  ingredient: RecipeIngredient,
  pantryIndex: ReadonlyMap<string, PantryItem[]>
): number {
  const key = normalizeIngredientName(ingredient.name);
  const matchingItems = pantryIndex.get(key);
  if (!matchingItems || matchingItems.length === 0) {
    return 0;
  }

  let totalAvailable = 0;
  for (const item of matchingItems) {
    const converted = convertQuantity(item.quantity, item.unit, ingredient.unit);
    if (converted !== null) {
      totalAvailable += converted;
    }
  }

  return totalAvailable;
}

/**
 * Cruza un listado de recetas contra el inventario actual de despensa y aplica
 * filtros opcionales de tiempo máximo, dificultad y compatibilidad con meal prep.
 */
export function matchRecipesToPantry(
  recipes: readonly Recipe[],
  pantryItems: readonly PantryItem[],
  options: MatchRecipesOptions = {}
): RecipePantryMatch[] {
  const pantryIndex = buildPantryIndex(pantryItems);
  const results: RecipePantryMatch[] = [];

  for (const recipe of recipes) {
    if (!options.includeInactive && recipe.status !== "active") {
      continue;
    }
    if (
      options.maxPrepMinutes !== undefined &&
      recipe.prep_minutes > options.maxPrepMinutes
    ) {
      continue;
    }
    if (options.difficulty !== undefined && recipe.difficulty !== options.difficulty) {
      continue;
    }
    if (options.mealPrepOnly && !recipe.meal_prep_friendly) {
      continue;
    }

    const availableIngredients: RecipeIngredient[] = [];
    const missingIngredients: MissingIngredient[] = [];

    for (const ingredient of recipe.ingredients) {
      const availableQty = getAvailableQuantityForIngredient(ingredient, pantryIndex);
      if (availableQty + 1e-6 >= ingredient.quantity) {
        availableIngredients.push(ingredient);
      } else {
        missingIngredients.push({
          ...ingredient,
          available_quantity: roundTo(availableQty, 2),
          missing_quantity: roundTo(Math.max(0, ingredient.quantity - availableQty), 2),
        });
      }
    }

    const totalIngredients = recipe.ingredients.length;
    const coveragePercent =
      totalIngredients === 0
        ? 100
        : Math.round((availableIngredients.length / totalIngredients) * 100);

    results.push({
      recipe,
      available_ingredients: availableIngredients,
      missing_ingredients: missingIngredients,
      coverage_percent: coveragePercent,
      can_cook_now: missingIngredients.length === 0,
    });
  }

  return results;
}

/**
 * Ordena las recetas recomendadas para hoy priorizando compatibilidad con despensa,
 * tiempo disponible y rotación anti-repetición basada en `last_cooked_at`.
 */
export function suggestRecipesForToday(
  recipes: readonly Recipe[],
  pantryItems: readonly PantryItem[],
  options: SuggestRecipesOptions = {}
): RecipeSuggestion[] {
  const cooldownDays = Math.max(1, Math.floor(options.cooldownDays ?? 7));
  const matches = matchRecipesToPantry(recipes, pantryItems, options);

  const suggestions: RecipeSuggestion[] = matches.map((match) => {
    const coverageScore = match.coverage_percent + (match.can_cook_now ? 15 : 0);

    let timeScore = 0;
    if (options.maxPrepMinutes !== undefined && options.maxPrepMinutes > 0) {
      const ratio = (options.maxPrepMinutes - match.recipe.prep_minutes) / options.maxPrepMinutes;
      timeScore = Math.max(0, Math.min(15, Math.round(ratio * 15)));
    } else {
      timeScore = Math.max(0, Math.min(15, Math.round((45 - match.recipe.prep_minutes) / 3)));
    }

    let daysSinceLastCooked: number | null = null;
    let recencyPenalty = 0;
    let recentlyCooked = false;

    if (match.recipe.last_cooked_at && options.todayISO) {
      const diff = diffCalendarDays(match.recipe.last_cooked_at, options.todayISO);
      if (diff !== null) {
        daysSinceLastCooked = diff;
        if (diff >= 0 && diff < cooldownDays) {
          recentlyCooked = true;
          recencyPenalty = Math.round(((cooldownDays - diff) / cooldownDays) * 50);
        }
      }
    }

    const score = coverageScore + timeScore - recencyPenalty;

    return {
      ...match,
      score,
      days_since_last_cooked: daysSinceLastCooked,
      recently_cooked: recentlyCooked,
    };
  });

  suggestions.sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    if (b.coverage_percent !== a.coverage_percent) {
      return b.coverage_percent - a.coverage_percent;
    }
    if (a.recipe.prep_minutes !== b.recipe.prep_minutes) {
      return a.recipe.prep_minutes - b.recipe.prep_minutes;
    }
    return normalizeIngredientName(a.recipe.name).localeCompare(
      normalizeIngredientName(b.recipe.name)
    );
  });

  return suggestions;
}
