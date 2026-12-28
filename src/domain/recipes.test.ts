import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { matchRecipesToPantry, suggestRecipesForToday } from "./recipes.ts";
import { createClientId } from "./schemas.ts";
import type { PantryItem, Recipe } from "./types.ts";

function buildRecipe(overrides: Partial<Recipe> & Pick<Recipe, "name" | "ingredients">): Recipe {
  return {
    id: createClientId(),
    description: "Receta de prueba",
    servings: 2,
    prep_minutes: 15,
    difficulty: "quick",
    meal_prep_friendly: false,
    status: "active",
    steps: ["Preparar ingredientes y cocinar."],
    estimated_kcal: 600,
    estimated_protein_g: 40,
    ...overrides,
  };
}

describe("matchRecipesToPantry", () => {
  it("cruza ingredientes normalizados con conversión métrica y calcula faltantes", () => {
    const pantry: PantryItem[] = [
      {
        id: createClientId(),
        name: "  Atún  en agua",
        quantity: 2,
        unit: "lata",
        low_stock_threshold: 1,
        status: "available",
      },
      {
        id: createClientId(),
        name: "Arroz blanco",
        quantity: 1,
        unit: "kg",
        low_stock_threshold: 0.2,
        status: "available",
      },
      {
        id: createClientId(),
        name: "Aguacate",
        quantity: 0.5,
        unit: "unidad",
        low_stock_threshold: 1,
        status: "low",
      },
    ];

    const fullRecipe = buildRecipe({
      name: "Bowl de atún con arroz",
      ingredients: [
        { name: "atun en agua", quantity: 1, unit: "lata" },
        { name: "Arroz Blanco", quantity: 200, unit: "g" },
      ],
    });

    const partialRecipe = buildRecipe({
      name: "Tostadas de aguacate y huevo",
      ingredients: [
        { name: "Aguacate", quantity: 1, unit: "unidad" },
        { name: "Huevo", quantity: 2, unit: "unidad" },
      ],
    });

    const matches = matchRecipesToPantry([fullRecipe, partialRecipe], pantry);

    assert.equal(matches.length, 2);
    assert.equal(matches[0]?.coverage_percent, 100);
    assert.equal(matches[0]?.can_cook_now, true);
    assert.equal(matches[0]?.missing_ingredients.length, 0);

    assert.equal(matches[1]?.coverage_percent, 0);
    assert.equal(matches[1]?.can_cook_now, false);
    assert.equal(matches[1]?.missing_ingredients.length, 2);
    assert.equal(matches[1]?.missing_ingredients[0]?.available_quantity, 0.5);
    assert.equal(matches[1]?.missing_ingredients[0]?.missing_quantity, 0.5);
  });

  it("filtra por maxPrepMinutes, difficulty, mealPrepOnly y excluye archivadas", () => {
    const recipes: Recipe[] = [
      buildRecipe({
        name: "Rápida meal prep",
        prep_minutes: 15,
        difficulty: "quick",
        meal_prep_friendly: true,
        ingredients: [{ name: "Avena", quantity: 80, unit: "g" }],
      }),
      buildRecipe({
        name: "Elaborada larga",
        prep_minutes: 55,
        difficulty: "elaborate",
        meal_prep_friendly: true,
        ingredients: [{ name: "Avena", quantity: 80, unit: "g" }],
      }),
      buildRecipe({
        name: "Archivada",
        prep_minutes: 10,
        difficulty: "quick",
        meal_prep_friendly: true,
        status: "archived",
        ingredients: [{ name: "Avena", quantity: 80, unit: "g" }],
      }),
    ];

    const filtered = matchRecipesToPantry(recipes, [], {
      maxPrepMinutes: 20,
      difficulty: "quick",
      mealPrepOnly: true,
    });

    assert.deepEqual(
      filtered.map((item) => item.recipe.name),
      ["Rápida meal prep"]
    );
  });
});

describe("suggestRecipesForToday", () => {
  it("penaliza recetas cocinadas recientemente para favorecer la rotación", () => {
    const pantry: PantryItem[] = [
      {
        id: createClientId(),
        name: "Pollo",
        quantity: 500,
        unit: "g",
        low_stock_threshold: 100,
        status: "available",
      },
      {
        id: createClientId(),
        name: "Arroz",
        quantity: 500,
        unit: "g",
        low_stock_threshold: 100,
        status: "available",
      },
      {
        id: createClientId(),
        name: "Pasta",
        quantity: 500,
        unit: "g",
        low_stock_threshold: 100,
        status: "available",
      },
    ];

    const cookedYesterday = buildRecipe({
      name: "Pollo con arroz",
      prep_minutes: 20,
      last_cooked_at: "2026-12-27T13:00:00Z",
      ingredients: [
        { name: "Pollo", quantity: 200, unit: "g" },
        { name: "Arroz", quantity: 150, unit: "g" },
      ],
    });

    const freshOption = buildRecipe({
      name: "Pollo con pasta",
      prep_minutes: 20,
      last_cooked_at: "2026-12-10T13:00:00Z",
      ingredients: [
        { name: "Pollo", quantity: 200, unit: "g" },
        { name: "Pasta", quantity: 150, unit: "g" },
      ],
    });

    const partialOption = buildRecipe({
      name: "Salmón con arroz",
      prep_minutes: 20,
      ingredients: [
        { name: "Salmón", quantity: 200, unit: "g" },
        { name: "Arroz", quantity: 150, unit: "g" },
      ],
    });

    const suggestions = suggestRecipesForToday(
      [cookedYesterday, partialOption, freshOption],
      pantry,
      { todayISO: "2026-12-28", cooldownDays: 7 }
    );

    assert.equal(suggestions[0]?.recipe.name, "Pollo con pasta");
    assert.equal(suggestions[0]?.recently_cooked, false);
    assert.equal(suggestions[1]?.recipe.name, "Pollo con arroz");
    assert.equal(suggestions[1]?.recently_cooked, true);
    assert.equal(suggestions[1]?.days_since_last_cooked, 1);
    assert.ok((suggestions[0]?.score ?? 0) > (suggestions[1]?.score ?? 0));
  });
});
