import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeDailySummary, DEFAULT_GOAL_PRESET } from "../domain/goals.ts";
import { generateShoppingList } from "../domain/shopping.ts";
import {
  applyAddBowelLog,
  applyAddMealLog,
  applyAddMealPlanEntry,
  applyAddPantryItem,
  applyAddRecipe,
  applyAddWaterLog,
  applyAddWeightLog,
  applyClearCheckedShoppingKeys,
  applyDeleteBowelLog,
  applyDeleteMealLog,
  applyDeleteMealPlanEntry,
  applyDeletePantryItem,
  applyDeleteRecipe,
  applyDeleteWaterLog,
  applyDeleteWeightLog,
  applyDuplicateMealLog,
  applyMarkRecipeCooked,
  applyMoveCheckedShoppingToPantry,
  applyToggleShoppingKey,
  applyUpdateGoalConfig,
  applyUpdateMealPlanEntry,
  applyUpdatePantryItem,
  applyUpdateRecipe,
  createEmptyState,
  getFrequentMeals,
  getLocalDateIso,
  getShoppingItemKey,
  toLocalIsoDateTime,
} from "./storeCore.ts";

const NOW = "2026-12-28T14:30:00.000-05:00";

describe("storeCore — estado offline-first y cola outbox", () => {
  it("inicia con DEFAULT_GOAL_PRESET en modo gain y sin registros", () => {
    const state = createEmptyState();
    assert.equal(state.goalConfig.mode, DEFAULT_GOAL_PRESET.mode);
    assert.equal(
      state.goalConfig.daily_kcal_target,
      DEFAULT_GOAL_PRESET.daily_kcal_target
    );
    assert.equal(
      state.goalConfig.daily_protein_g_target,
      DEFAULT_GOAL_PRESET.daily_protein_g_target
    );
    assert.equal(
      state.goalConfig.daily_water_ml_target,
      DEFAULT_GOAL_PRESET.daily_water_ml_target
    );
    assert.equal(state.outboxQueue.length, 0);
  });

  it("registra agua rápida (+250 ml y +500 ml), encola en outbox y rechaza inválidos", () => {
    let state = createEmptyState();
    const res1 = applyAddWaterLog(state, 250, NOW);
    assert.equal(res1.result.ok, true);
    state = res1.nextState;

    const res2 = applyAddWaterLog(state, 500, NOW);
    assert.equal(res2.result.ok, true);
    state = res2.nextState;

    assert.equal(state.waterLogs.length, 2);
    assert.equal(state.outboxQueue.length, 2);
    assert.equal(state.outboxQueue[0]?.entity, "water_logs");

    const summary = computeDailySummary(
      state.goalConfig,
      state.mealLogs,
      state.waterLogs,
      "2026-12-28"
    );
    assert.equal(summary.consumed_water_ml, 750);

    const invalid = applyAddWaterLog(state, 0, NOW);
    assert.equal(invalid.result.ok, false);
    assert.equal(invalid.nextState.waterLogs.length, 2);
  });

  it("añade comida, permite repetirla en 1 toque y calcula frecuentes", () => {
    let state = createEmptyState();
    const added = applyAddMealLog(
      state,
      {
        name: "Arroz con pollo",
        meal_type: "lunch",
        kcal: 680,
        protein_g: 46,
        is_frequent: true,
      },
      NOW
    );
    assert.equal(added.result.ok, true);
    if (!added.result.ok) return;
    state = added.nextState;

    const duplicated = applyDuplicateMealLog(
      state,
      added.result.data.id,
      "2026-12-28T19:00:00.000-05:00"
    );
    assert.equal(duplicated.result.ok, true);
    if (!duplicated.result.ok) return;
    state = duplicated.nextState;

    assert.equal(state.mealLogs.length, 2);
    assert.notEqual(duplicated.result.data.id, added.result.data.id);
    assert.equal(state.outboxQueue.length, 2);

    const frequent = getFrequentMeals(state.mealLogs, 5);
    assert.equal(frequent.length, 1);
    assert.equal(frequent[0]?.occurrences, 2);
    assert.equal(frequent[0]?.meal.name, "Arroz con pollo");
  });

  it("valida deposición (1–7) y peso (kg) con notas opcionales", () => {
    let state = createEmptyState();

    const badBowel = applyAddBowelLog(state, 9, "", NOW);
    assert.equal(badBowel.result.ok, false);

    const okBowel = applyAddBowelLog(state, 4, "  Sin novedad  ", NOW);
    assert.equal(okBowel.result.ok, true);
    if (!okBowel.result.ok) return;
    assert.equal(okBowel.result.data.note, "Sin novedad");
    state = okBowel.nextState;

    const badWeight = applyAddWeightLog(state, 10, undefined, NOW);
    assert.equal(badWeight.result.ok, false);

    const okWeight = applyAddWeightLog(state, 73.4, "En ayunas", NOW);
    assert.equal(okWeight.result.ok, true);
    if (!okWeight.result.ok) return;
    assert.equal(okWeight.result.data.weight_kg, 73.4);
    state = okWeight.nextState;

    assert.equal(state.bowelLogs.length, 1);
    assert.equal(state.weightLogs.length, 1);
    assert.equal(state.outboxQueue.length, 2);
  });

  it("actualiza metas con PATCH parcial sin sobrescribir campos omitidos y permite limpiar peso objetivo", () => {
    let state = createEmptyState();

    const emptyPatch = applyUpdateGoalConfig(state, {}, NOW);
    assert.equal(emptyPatch.result.ok, false);

    const patch1 = applyUpdateGoalConfig(
      state,
      { mode: "maintain", target_weight_kg: 76.5 },
      NOW
    );
    assert.equal(patch1.result.ok, true);
    state = patch1.nextState;
    assert.equal(state.goalConfig.mode, "maintain");
    assert.equal(state.goalConfig.daily_kcal_target, DEFAULT_GOAL_PRESET.daily_kcal_target);
    assert.equal(state.goalConfig.target_weight_kg, 76.5);

    const patch2 = applyUpdateGoalConfig(
      state,
      { mode: "lose", target_weight_kg: null },
      NOW
    );
    assert.equal(patch2.result.ok, true);
    state = patch2.nextState;
    assert.equal(state.goalConfig.mode, "lose");
    assert.equal(state.goalConfig.target_weight_kg, undefined);
    // Compactación idempotente por (goal_configs, id)
    assert.equal(state.outboxQueue.length, 1);
  });

  it("elimina registros locales y cancela operaciones outbox no sincronizadas", () => {
    let state = createEmptyState();

    const m = applyAddMealLog(
      state,
      { name: "Avena", meal_type: "breakfast", kcal: 420, protein_g: 22 },
      NOW
    );
    assert.equal(m.result.ok, true);
    if (!m.result.ok) return;
    state = m.nextState;

    const w = applyAddWaterLog(state, 250, NOW);
    assert.equal(w.result.ok, true);
    if (!w.result.ok) return;
    state = w.nextState;

    const b = applyAddBowelLog(state, 4, undefined, NOW);
    assert.equal(b.result.ok, true);
    if (!b.result.ok) return;
    state = b.nextState;

    const kg = applyAddWeightLog(state, 72.1, undefined, NOW);
    assert.equal(kg.result.ok, true);
    if (!kg.result.ok) return;
    state = kg.nextState;

    assert.equal(state.outboxQueue.length, 4);

    state = applyDeleteMealLog(state, m.result.data.id, NOW).nextState;
    state = applyDeleteWaterLog(state, w.result.data.id, NOW).nextState;
    state = applyDeleteBowelLog(state, b.result.data.id, NOW).nextState;
    state = applyDeleteWeightLog(state, kg.result.data.id, NOW).nextState;

    assert.equal(state.mealLogs.length, 0);
    assert.equal(state.waterLogs.length, 0);
    assert.equal(state.bowelLogs.length, 0);
    assert.equal(state.weightLogs.length, 0);
    // Como eran altas locales nunca sincronizadas, la cola queda limpia.
    assert.equal(state.outboxQueue.length, 0);
  });

  it("genera timestamp ISO local consistente con la fecha local", () => {
    const sampleDate = new Date(2026, 11, 28, 22, 15, 30, 123);
    const localDate = getLocalDateIso(sampleDate);
    const iso = toLocalIsoDateTime(sampleDate);

    assert.equal(localDate, "2026-12-28");
    assert.equal(iso.slice(0, 10), localDate);
    assert.ok(Number.isFinite(Date.parse(iso)));
  });

  it("gestiona CRUD de despensa con validación Zod, estado automático, PATCH parcial y outbox", () => {
    let state = createEmptyState();

    const invalid = applyAddPantryItem(
      state,
      { name: " ", quantity: -2, unit: "g" },
      NOW
    );
    assert.equal(invalid.result.ok, false);

    const created = applyAddPantryItem(
      state,
      {
        name: "Pechuga de pollo",
        quantity: 600,
        unit: "g",
        low_stock_threshold: 300,
        expires_at: "2026-12-30",
      },
      NOW
    );
    assert.equal(created.result.ok, true);
    if (!created.result.ok) return;
    assert.equal(created.result.data.status, "available");
    state = created.nextState;
    assert.equal(state.outboxQueue.length, 1);
    assert.equal(state.outboxQueue[0]?.entity, "pantry_items");

    // PATCH parcial reduce cantidad -> deriva estado "low" sin borrar expires_at ni low_stock_threshold
    const patched = applyUpdatePantryItem(
      state,
      created.result.data.id,
      { quantity: 250 },
      NOW
    );
    assert.equal(patched.result.ok, true);
    if (!patched.result.ok) return;
    assert.equal(patched.result.data.status, "low");
    assert.equal(patched.result.data.expires_at, "2026-12-30");
    assert.equal(patched.result.data.low_stock_threshold, 300);
    state = patched.nextState;
    // Compactación idempotente upsert + patch = upsert
    assert.equal(state.outboxQueue.length, 1);

    // Limpiar fecha de vencimiento con null
    const clearedExpiry = applyUpdatePantryItem(
      state,
      created.result.data.id,
      { expires_at: null },
      NOW
    );
    assert.equal(clearedExpiry.result.ok, true);
    if (!clearedExpiry.result.ok) return;
    assert.equal(clearedExpiry.result.data.expires_at, undefined);
    state = clearedExpiry.nextState;

    // Eliminar producto local nunca sincronizado limpia la cola
    const deleted = applyDeletePantryItem(state, created.result.data.id, NOW);
    assert.equal(deleted.result.ok, true);
    assert.equal(deleted.nextState.pantryItems.length, 0);
    assert.equal(deleted.nextState.outboxQueue.length, 0);
  });

  it("gestiona CRUD de recetas y markRecipeCooked para rotación anti-repetición", () => {
    let state = createEmptyState();

    const invalid = applyAddRecipe(
      state,
      {
        name: "Sin ingredientes",
        prep_minutes: 10,
        ingredients: [],
        steps: ["Mezclar"],
        estimated_kcal: 300,
        estimated_protein_g: 20,
      },
      NOW
    );
    assert.equal(invalid.result.ok, false);

    const created = applyAddRecipe(
      state,
      {
        name: "Arroz salteado con huevo",
        description: "Rápido para aprender a saltear en sartén.",
        servings: 2,
        prep_minutes: 15,
        difficulty: "quick",
        meal_prep_friendly: true,
        ingredients: [
          { name: "Arroz", quantity: 200, unit: "g" },
          { name: "Huevo", quantity: 3, unit: "unidad" },
        ],
        steps: [
          "Calienta la sartén con un hilo de aceite.",
          "Saltea el arroz cocido y añade los huevos batidos.",
        ],
        estimated_kcal: 540,
        estimated_protein_g: 26,
      },
      NOW
    );
    assert.equal(created.result.ok, true);
    if (!created.result.ok) return;
    state = created.nextState;
    assert.equal(state.recipes.length, 1);
    assert.equal(state.outboxQueue.length, 1);
    assert.equal(state.outboxQueue[0]?.entity, "recipes");

    // PATCH parcial no sobrescribe meal_prep_friendly ni difficulty
    const updated = applyUpdateRecipe(
      state,
      created.result.data.id,
      { prep_minutes: 20 },
      NOW
    );
    assert.equal(updated.result.ok, true);
    if (!updated.result.ok) return;
    assert.equal(updated.result.data.prep_minutes, 20);
    assert.equal(updated.result.data.meal_prep_friendly, true);
    assert.equal(updated.result.data.difficulty, "quick");
    state = updated.nextState;

    // Marcar como cocinada actualiza last_cooked_at
    const cookedAt = "2026-12-28T20:00:00.000-05:00";
    const cooked = applyMarkRecipeCooked(state, created.result.data.id, cookedAt);
    assert.equal(cooked.result.ok, true);
    if (!cooked.result.ok) return;
    assert.equal(cooked.result.data.last_cooked_at, cookedAt);
    state = cooked.nextState;
    assert.equal(state.outboxQueue.length, 1);

    const deleted = applyDeleteRecipe(state, created.result.data.id, NOW);
    assert.equal(deleted.result.ok, true);
    assert.equal(deleted.nextState.recipes.length, 0);
    assert.equal(deleted.nextState.outboxQueue.length, 0);
  });

  it("gestiona plan de comidas, estado offline de compras y traslado a despensa", () => {
    let state = createEmptyState();

    const recipeRes = applyAddRecipe(
      state,
      {
        name: "Bowl de avena proteica",
        servings: 1,
        prep_minutes: 10,
        difficulty: "quick",
        meal_prep_friendly: true,
        ingredients: [
          { name: "Avena", quantity: 100, unit: "g" },
          { name: "Leche", quantity: 300, unit: "ml" },
        ],
        steps: ["Mezcla avena y leche en un tazón."],
        estimated_kcal: 450,
        estimated_protein_g: 24,
      },
      NOW
    );
    assert.equal(recipeRes.result.ok, true);
    if (!recipeRes.result.ok) return;
    state = recipeRes.nextState;

    const pantryRes = applyAddPantryItem(
      state,
      { name: "Avena", quantity: 40, unit: "g", low_stock_threshold: 50 },
      NOW
    );
    assert.equal(pantryRes.result.ok, true);
    if (!pantryRes.result.ok) return;
    const avenaPantryId = pantryRes.result.data.id;
    state = pantryRes.nextState;

    // Rechaza plan con receta inexistente
    const invalidPlan = applyAddMealPlanEntry(
      state,
      {
        planned_date: "2026-12-29",
        meal_slot: "breakfast",
        recipe_id: "11111111-1111-4111-8111-111111111111",
      },
      NOW
    );
    assert.equal(invalidPlan.result.ok, false);

    const planRes = applyAddMealPlanEntry(
      state,
      {
        planned_date: "2026-12-29",
        meal_slot: "breakfast",
        recipe_id: recipeRes.result.data.id,
        servings: 2,
      },
      NOW
    );
    assert.equal(planRes.result.ok, true);
    if (!planRes.result.ok) return;
    state = planRes.nextState;

    const patchedPlan = applyUpdateMealPlanEntry(
      state,
      planRes.result.data.id,
      { servings: 1 },
      NOW
    );
    assert.equal(patchedPlan.result.ok, true);
    if (!patchedPlan.result.ok) return;
    assert.equal(patchedPlan.result.data.servings, 1);
    assert.equal(patchedPlan.result.data.status, "planned");
    state = patchedPlan.nextState;

    // Lista de compras: faltan 60 g de avena y 300 ml de leche
    const shopping = generateShoppingList(
      state.mealPlanEntries,
      state.recipes,
      state.pantryItems
    );
    assert.equal(shopping.length, 2);

    const avenaKey = getShoppingItemKey("avena", "g");
    const lecheKey = getShoppingItemKey("leche", "ml");

    state = applyToggleShoppingKey(state, avenaKey).nextState;
    state = applyToggleShoppingKey(state, lecheKey).nextState;
    assert.equal(state.checkedShoppingKeys.length, 2);

    // Desmarcar y limpiar funciona
    state = applyToggleShoppingKey(state, lecheKey).nextState;
    assert.deepEqual(state.checkedShoppingKeys, [avenaKey]);

    // Pasar el artículo marcado (60 g de avena) a despensa suma a los 40 g existentes = 100 g
    const checkedItems = shopping.filter((item) =>
      state.checkedShoppingKeys.includes(
        getShoppingItemKey(item.normalized_name, item.unit)
      )
    );
    const moved = applyMoveCheckedShoppingToPantry(state, checkedItems, NOW);
    assert.equal(moved.result.ok, true);
    assert.equal(moved.result.data, 1);
    state = moved.nextState;

    const updatedAvena = state.pantryItems.find(
      (item) => item.id === avenaPantryId
    );
    assert.equal(updatedAvena?.quantity, 100);
    assert.equal(updatedAvena?.status, "available");
    assert.equal(state.checkedShoppingKeys.length, 0);

    // Limpiar selección y borrar plan
    state = applyToggleShoppingKey(state, lecheKey).nextState;
    state = applyClearCheckedShoppingKeys(state).nextState;
    assert.equal(state.checkedShoppingKeys.length, 0);

    const deletedPlan = applyDeleteMealPlanEntry(state, planRes.result.data.id, NOW);
    assert.equal(deletedPlan.result.ok, true);
    assert.equal(deletedPlan.nextState.mealPlanEntries.length, 0);
  });
});
