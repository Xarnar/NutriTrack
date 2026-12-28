import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createBowelLogSchema,
  createClientId,
  createGoalConfigSchema,
  createMealLogSchema,
  createMealPlanEntrySchema,
  createPantryItemSchema,
  createRecipeSchema,
  createWaterLogSchema,
  createWeightLogSchema,
  patchBowelLogSchema,
  patchGoalConfigSchema,
  patchMealLogSchema,
  patchMealPlanEntrySchema,
  patchPantryItemSchema,
  patchRecipeSchema,
  registerClientIdGenerator,
  resetClientIdGenerator,
  uuidV4Schema,
} from "./schemas.ts";

describe("createClientId", () => {
  it("genera UUIDs v4 válidos y distintos en cada llamada", () => {
    const first = createClientId();
    const second = createClientId();

    assert.notEqual(first, second);
    assert.equal(uuidV4Schema.safeParse(first).success, true);
    assert.equal(uuidV4Schema.safeParse(second).success, true);
  });

  it("usa fallback seguro con getRandomValues cuando randomUUID no está disponible", () => {
    const originalCrypto = globalThis.crypto;
    const mockCrypto = {
      getRandomValues: (arr: Uint8Array) => {
        for (let i = 0; i < arr.length; i += 1) {
          arr[i] = (i * 17 + 5) & 0xff;
        }
        return arr;
      },
    } as Crypto;

    Object.defineProperty(globalThis, "crypto", {
      value: mockCrypto,
      configurable: true,
    });

    try {
      const id = createClientId();
      assert.equal(uuidV4Schema.safeParse(id).success, true);
    } finally {
      Object.defineProperty(globalThis, "crypto", {
        value: originalCrypto,
        configurable: true,
      });
    }
  });

  it("usa el generador registrado mediante registerClientIdGenerator y vuelve al comportamiento por defecto al limpiar", () => {
    const fixedUuid = "11111111-2222-4333-8444-555555555555";
    registerClientIdGenerator(() => fixedUuid);

    try {
      assert.equal(createClientId(), fixedUuid);
    } finally {
      resetClientIdGenerator();
    }

    const fallbackId = createClientId();
    assert.notEqual(fallbackId, fixedUuid);
    assert.equal(uuidV4Schema.safeParse(fallbackId).success, true);
  });
});

describe("esquemas de creación", () => {
  it("aplica el preset inicial gain en GoalConfig y genera UUID v4", () => {
    const goal = createGoalConfigSchema.parse({
      daily_kcal_target: 2800,
      daily_protein_g_target: 150,
      daily_water_ml_target: 2500,
      target_weight_kg: 72,
    });

    assert.equal(goal.mode, "gain");
    assert.equal(uuidV4Schema.safeParse(goal.id).success, true);
    assert.equal(goal.target_weight_kg, 72);
  });

  it("valida BowelLog únicamente con enteros del 1 al 7", () => {
    const valid = createBowelLogSchema.parse({
      scale: 4,
      note: "Sin molestias",
      logged_at: "2026-12-28T08:30:00Z",
    });
    assert.equal(valid.scale, 4);

    assert.equal(
      createBowelLogSchema.safeParse({ scale: 0, logged_at: "2026-12-28T08:30:00Z" }).success,
      false
    );
    assert.equal(
      createBowelLogSchema.safeParse({ scale: 8, logged_at: "2026-12-28T08:30:00Z" }).success,
      false
    );
    assert.equal(
      createBowelLogSchema.safeParse({ scale: 3.5, logged_at: "2026-12-28T08:30:00Z" }).success,
      false
    );
  });

  it("valida MealLog, WaterLog, WeightLog, PantryItem, Recipe y MealPlanEntry", () => {
    const recipe = createRecipeSchema.parse({
      name: "Avena con proteína",
      prep_minutes: 10,
      ingredients: [{ name: "Avena", quantity: 80, unit: "g" }],
      steps: ["Cocinar la avena con agua o leche."],
      estimated_kcal: 480,
      estimated_protein_g: 32,
    });
    assert.equal(recipe.difficulty, "quick");
    assert.equal(recipe.meal_prep_friendly, false);
    assert.equal(recipe.status, "active");

    const meal = createMealLogSchema.parse({
      name: "Desayuno energético",
      meal_type: "breakfast",
      kcal: 500,
      protein_g: 34,
      recipe_id: recipe.id,
      logged_at: "2026-12-28T08:00:00Z",
    });
    assert.equal(meal.carbs_g, 0);
    assert.equal(meal.is_frequent, false);

    const water = createWaterLogSchema.parse({
      amount_ml: 250,
      logged_at: "2026-12-28T09:00:00Z",
    });
    assert.equal(water.amount_ml, 250);

    const weight = createWeightLogSchema.parse({
      weight_kg: 68.4,
      logged_at: "2026-12-28",
    });
    assert.equal(weight.weight_kg, 68.4);

    const pantry = createPantryItemSchema.parse({
      name: "Avena",
      quantity: 500,
      unit: "g",
    });
    assert.equal(pantry.low_stock_threshold, 0);
    assert.equal(pantry.status, "available");

    const plan = createMealPlanEntrySchema.parse({
      planned_date: "2026-12-29",
      meal_slot: "breakfast",
      recipe_id: recipe.id,
    });
    assert.equal(plan.servings, 1);
    assert.equal(plan.status, "planned");
  });

  it("rechaza fechas calendario inválidas como 2026-02-30", () => {
    const result = createMealPlanEntrySchema.safeParse({
      planned_date: "2026-02-30",
      meal_slot: "lunch",
      recipe_id: createClientId(),
    });
    assert.equal(result.success, false);
  });
});

describe("esquemas PATCH en Zod v4 (sin defaults ocultos)", () => {
  it("no inyecta defaults en campos omitidos de patchMealLogSchema", () => {
    const parsed = patchMealLogSchema.parse({ name: "Almuerzo actualizado" });

    assert.deepEqual(parsed, { name: "Almuerzo actualizado" });
    assert.equal("carbs_g" in parsed, false);
    assert.equal("fat_g" in parsed, false);
    assert.equal("is_frequent" in parsed, false);
  });

  it("no inyecta defaults en campos omitidos de patchRecipeSchema", () => {
    const parsed = patchRecipeSchema.parse({ prep_minutes: 25 });

    assert.deepEqual(parsed, { prep_minutes: 25 });
    assert.equal("difficulty" in parsed, false);
    assert.equal("meal_prep_friendly" in parsed, false);
    assert.equal("status" in parsed, false);
    assert.equal("servings" in parsed, false);
    assert.equal("description" in parsed, false);
  });

  it("no inyecta defaults en patchGoalConfigSchema, patchPantryItemSchema ni patchMealPlanEntrySchema", () => {
    const goalPatch = patchGoalConfigSchema.parse({ daily_kcal_target: 2900 });
    assert.deepEqual(goalPatch, { daily_kcal_target: 2900 });
    assert.equal("mode" in goalPatch, false);

    const pantryPatch = patchPantryItemSchema.parse({ quantity: 250 });
    assert.deepEqual(pantryPatch, { quantity: 250 });
    assert.equal("status" in pantryPatch, false);
    assert.equal("low_stock_threshold" in pantryPatch, false);

    const planPatch = patchMealPlanEntrySchema.parse({ status: "cooked" });
    assert.deepEqual(planPatch, { status: "cooked" });
    assert.equal("servings" in planPatch, false);
  });

  it("rechaza payloads PATCH vacíos con mensaje claro en español", () => {
    const result = patchBowelLogSchema.safeParse({});
    assert.equal(result.success, false);
    if (!result.success) {
      assert.match(result.error.issues[0]?.message ?? "", /al menos un campo/i);
    }
  });
});
