import {
  convertQuantity,
  normalizeIngredientName,
  normalizeUnit,
} from "./pantry.ts";
import type { MealPlanEntry, PantryItem, Recipe } from "./types.ts";

export interface ShoppingListItem {
  name: string;
  normalized_name: string;
  unit: string;
  required_quantity: number;
  available_quantity: number;
  missing_quantity: number;
  recipe_ids: string[];
}

interface IngredientAccumulator {
  name: string;
  normalized_name: string;
  unit: string;
  required_quantity: number;
  recipe_ids: Set<string>;
}

interface MutablePantryStock {
  normalized_name: string;
  unit: string;
  remaining_quantity: number;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Genera la lista de compras consolidada a partir de las entradas planificadas (`planned`),
 * restando el stock activo disponible en despensa y devolviendo únicamente faltantes (> 0).
 */
export function generateShoppingList(
  planEntries: readonly MealPlanEntry[],
  recipes: readonly Recipe[],
  pantryItems: readonly PantryItem[]
): ShoppingListItem[] {
  const recipeMap = new Map<string, Recipe>();
  for (const recipe of recipes) {
    recipeMap.set(recipe.id, recipe);
  }

  const grouped = new Map<string, IngredientAccumulator>();

  for (const entry of planEntries) {
    if (entry.status !== "planned") {
      continue;
    }

    const recipe = recipeMap.get(entry.recipe_id);
    if (!recipe || recipe.servings <= 0) {
      continue;
    }

    const scale = entry.servings / recipe.servings;

    for (const ingredient of recipe.ingredients) {
      const normalizedName = normalizeIngredientName(ingredient.name);
      const normalizedUnit = normalizeUnit(ingredient.unit);
      const key = `${normalizedName}::${normalizedUnit}`;
      const scaledQty = ingredient.quantity * scale;

      const existing = grouped.get(key);
      if (existing) {
        existing.required_quantity += scaledQty;
        existing.recipe_ids.add(recipe.id);
      } else {
        grouped.set(key, {
          name: ingredient.name.trim(),
          normalized_name: normalizedName,
          unit: normalizedUnit,
          required_quantity: scaledQty,
          recipe_ids: new Set([recipe.id]),
        });
      }
    }
  }

  const mutableStock: MutablePantryStock[] = [];
  for (const item of pantryItems) {
    if (item.status === "archived" || item.quantity <= 0) {
      continue;
    }
    mutableStock.push({
      normalized_name: normalizeIngredientName(item.name),
      unit: normalizeUnit(item.unit),
      remaining_quantity: item.quantity,
    });
  }

  const shoppingItems: ShoppingListItem[] = [];

  for (const group of grouped.values()) {
    let availableInGroupUnit = 0;
    let stillNeeded = group.required_quantity;

    for (const stock of mutableStock) {
      if (stock.normalized_name !== group.normalized_name || stock.remaining_quantity <= 0) {
        continue;
      }

      const convertedAvailable = convertQuantity(
        stock.remaining_quantity,
        stock.unit,
        group.unit
      );
      if (convertedAvailable === null) {
        continue;
      }

      const usedInGroupUnit = Math.min(stillNeeded, convertedAvailable);
      availableInGroupUnit += usedInGroupUnit;
      stillNeeded -= usedInGroupUnit;

      const usedInStockUnit = convertQuantity(usedInGroupUnit, group.unit, stock.unit);
      if (usedInStockUnit !== null) {
        stock.remaining_quantity = Math.max(0, stock.remaining_quantity - usedInStockUnit);
      }

      if (stillNeeded <= 1e-6) {
        break;
      }
    }

    const missingQuantity = roundTo(Math.max(0, group.required_quantity - availableInGroupUnit), 2);
    if (missingQuantity > 0) {
      shoppingItems.push({
        name: group.name,
        normalized_name: group.normalized_name,
        unit: group.unit,
        required_quantity: roundTo(group.required_quantity, 2),
        available_quantity: roundTo(availableInGroupUnit, 2),
        missing_quantity: missingQuantity,
        recipe_ids: Array.from(group.recipe_ids).sort(),
      });
    }
  }

  shoppingItems.sort((a, b) => {
    const byName = a.normalized_name.localeCompare(b.normalized_name);
    if (byName !== 0) {
      return byName;
    }
    return a.unit.localeCompare(b.unit);
  });

  return shoppingItems;
}
