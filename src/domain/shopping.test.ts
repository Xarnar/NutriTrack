import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createClientId } from "./schemas.ts";
import { generateShoppingList } from "./shopping.ts";
import type { MealPlanEntry, PantryItem, Recipe } from "./types.ts";

describe("generateShoppingList", () => {
  it("agrupa ingredientes normalizados, escala porciones, resta despensa y devuelve solo faltantes", () => {
    const recipeA: Recipe = {
      id: createClientId(),
      name: "Bowl de pollo y arroz",
      description: "",
      servings: 2,
      prep_minutes: 20,
      difficulty: "quick",
      meal_prep_friendly: true,
      status: "active",
      ingredients: [
        { name: "Pechuga de Pollo", quantity: 400, unit: "g" },
        { name: "Arroz blanco", quantity: 200, unit: "g" },
        { name: "Brócoli", quantity: 150, unit: "g" },
      ],
      steps: ["Cocinar todo."],
      estimated_kcal: 650,
      estimated_protein_g: 48,
    };

    const recipeB: Recipe = {
      id: createClientId(),
      name: "Salteado de pollo con brócoli",
      description: "",
      servings: 1,
      prep_minutes: 15,
      difficulty: "quick",
      meal_prep_friendly: false,
      status: "active",
      ingredients: [
        { name: "  pechuga   de pollo ", quantity: 200, unit: "G" },
        { name: "Brocoli", quantity: 100, unit: "g" },
      ],
      steps: ["Saltear en sartén."],
      estimated_kcal: 450,
      estimated_protein_g: 38,
    };

    const planEntries: MealPlanEntry[] = [
      {
        id: createClientId(),
        planned_date: "2026-12-29",
        meal_slot: "lunch",
        recipe_id: recipeA.id,
        servings: 2, // escala 1x -> 400g pollo, 200g arroz, 150g brócoli
        status: "planned",
      },
      {
        id: createClientId(),
        planned_date: "2026-12-30",
        meal_slot: "dinner",
        recipe_id: recipeB.id,
        servings: 2, // escala 2x -> 400g pollo, 200g brócoli
        status: "planned",
      },
      {
        id: createClientId(),
        planned_date: "2026-12-28",
        meal_slot: "lunch",
        recipe_id: recipeB.id,
        servings: 2, // ya cocinada -> debe ignorarse
        status: "cooked",
      },
      {
        id: createClientId(),
        planned_date: "2026-12-28",
        meal_slot: "dinner",
        recipe_id: recipeB.id,
        servings: 1, // omitida -> debe ignorarse
        status: "skipped",
      },
    ];

    const pantryItems: PantryItem[] = [
      {
        id: createClientId(),
        name: "Arroz blanco",
        quantity: 0.5, // 500 g -> cubre completamente los 200 g requeridos
        unit: "kg",
        low_stock_threshold: 0.2,
        status: "available",
      },
      {
        id: createClientId(),
        name: "Pechuga de pollo",
        quantity: 300, // cubre parcialmente los 800 g -> faltan 500 g
        unit: "g",
        low_stock_threshold: 100,
        status: "available",
      },
      {
        id: createClientId(),
        name: "Brócoli",
        quantity: 500, // archivado -> debe ignorarse
        unit: "g",
        low_stock_threshold: 100,
        status: "archived",
      },
    ];

    const list = generateShoppingList(planEntries, [recipeA, recipeB], pantryItems);

    assert.equal(list.length, 2);

    const brocoli = list[0];
    assert.equal(brocoli?.normalized_name, "brocoli");
    assert.equal(brocoli?.unit, "g");
    assert.equal(brocoli?.required_quantity, 350);
    assert.equal(brocoli?.available_quantity, 0);
    assert.equal(brocoli?.missing_quantity, 350);
    assert.deepEqual(brocoli?.recipe_ids, [recipeA.id, recipeB.id].sort());

    const pollo = list[1];
    assert.equal(pollo?.normalized_name, "pechuga de pollo");
    assert.equal(pollo?.unit, "g");
    assert.equal(pollo?.required_quantity, 800);
    assert.equal(pollo?.available_quantity, 300);
    assert.equal(pollo?.missing_quantity, 500);
    assert.deepEqual(pollo?.recipe_ids, [recipeA.id, recipeB.id].sort());
  });

  it("devuelve lista vacía si toda la despensa cubre el plan", () => {
    const recipe: Recipe = {
      id: createClientId(),
      name: "Avena simple",
      description: "",
      servings: 1,
      prep_minutes: 5,
      difficulty: "quick",
      meal_prep_friendly: false,
      status: "active",
      ingredients: [{ name: "Avena", quantity: 80, unit: "g" }],
      steps: ["Servir."],
      estimated_kcal: 300,
      estimated_protein_g: 10,
    };

    const list = generateShoppingList(
      [
        {
          id: createClientId(),
          planned_date: "2026-12-29",
          meal_slot: "breakfast",
          recipe_id: recipe.id,
          servings: 1,
          status: "planned",
        },
      ],
      [recipe],
      [
        {
          id: createClientId(),
          name: "Avena",
          quantity: 500,
          unit: "g",
          low_stock_threshold: 100,
          status: "available",
        },
      ]
    );

    assert.deepEqual(list, []);
  });
});
