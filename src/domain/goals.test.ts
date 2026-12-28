import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_GOAL_PRESET,
  NON_MEDICAL_NOTICE,
  computeDailySummary,
  computeWeightTrend,
} from "./goals.ts";
import { createClientId } from "./schemas.ts";
import type { MealLog, WaterLog, WeightLog } from "./types.ts";

describe("DEFAULT_GOAL_PRESET", () => {
  it("inicia en modo gain (subir de peso y masa muscular)", () => {
    assert.equal(DEFAULT_GOAL_PRESET.mode, "gain");
    assert.ok(DEFAULT_GOAL_PRESET.daily_kcal_target > 2000);
    assert.ok(DEFAULT_GOAL_PRESET.daily_protein_g_target > 100);
    assert.ok(DEFAULT_GOAL_PRESET.daily_water_ml_target >= 2000);
  });
});

describe("computeDailySummary", () => {
  it("suma solo los registros de la fecha indicada y calcula restantes y porcentajes", () => {
    const meals: MealLog[] = [
      {
        id: createClientId(),
        name: "Desayuno",
        meal_type: "breakfast",
        kcal: 700,
        protein_g: 40,
        carbs_g: 80,
        fat_g: 22,
        logged_at: "2026-12-28T08:00:00Z",
        is_frequent: true,
      },
      {
        id: createClientId(),
        name: "Almuerzo",
        meal_type: "lunch",
        kcal: 950,
        protein_g: 55,
        carbs_g: 100,
        fat_g: 30,
        logged_at: "2026-12-28T13:30:00Z",
        is_frequent: false,
      },
      {
        id: createClientId(),
        name: "Comida de ayer",
        meal_type: "dinner",
        kcal: 800,
        protein_g: 45,
        carbs_g: 70,
        fat_g: 25,
        logged_at: "2026-12-27T20:00:00Z",
        is_frequent: false,
      },
    ];

    const waterLogs: WaterLog[] = [
      { id: createClientId(), amount_ml: 500, logged_at: "2026-12-28T08:30:00Z" },
      { id: createClientId(), amount_ml: 2250, logged_at: "2026-12-28T17:00:00Z" },
      { id: createClientId(), amount_ml: 500, logged_at: "2026-12-27T18:00:00Z" },
    ];

    const summary = computeDailySummary(DEFAULT_GOAL_PRESET, meals, waterLogs, "2026-12-28");

    assert.equal(summary.date, "2026-12-28");
    assert.equal(summary.goal_mode, "gain");
    assert.equal(summary.consumed_kcal, 1650);
    assert.equal(summary.consumed_protein_g, 95);
    assert.equal(summary.consumed_carbs_g, 180);
    assert.equal(summary.consumed_fat_g, 52);
    assert.equal(summary.consumed_water_ml, 2750);
    assert.equal(summary.remaining_kcal, 1050);
    assert.equal(summary.remaining_protein_g, 45);
    assert.equal(summary.remaining_water_ml, 0);
    assert.equal(summary.kcal_percent, 61);
    assert.equal(summary.protein_percent, 68);
    assert.equal(summary.water_percent, 110);
    assert.equal(summary.water_bar_percent, 100);
    assert.equal(summary.meal_count, 2);
    assert.equal(summary.water_log_count, 2);
    assert.equal(summary.notice, NON_MEDICAL_NOTICE);
  });

  it("devuelve ceros y meta completa restante cuando no hay registros ese día", () => {
    const summary = computeDailySummary(DEFAULT_GOAL_PRESET, [], [], "2026-12-28");

    assert.equal(summary.consumed_kcal, 0);
    assert.equal(summary.remaining_kcal, DEFAULT_GOAL_PRESET.daily_kcal_target);
    assert.equal(summary.kcal_percent, 0);
    assert.equal(summary.notice, NON_MEDICAL_NOTICE);
  });
});

describe("computeWeightTrend", () => {
  it("maneja lista vacía y registro único sin fabricar tendencia", () => {
    const empty = computeWeightTrend([], 14);
    assert.equal(empty.sample_count, 0);
    assert.equal(empty.delta_kg, null);
    assert.equal(empty.average_weight_kg, null);
    assert.equal(empty.direction, "insufficient_data");

    const single = computeWeightTrend(
      [{ id: createClientId(), weight_kg: 68.5, logged_at: "2026-12-28" }],
      14
    );
    assert.equal(single.sample_count, 1);
    assert.equal(single.delta_kg, 0);
    assert.equal(single.average_weight_kg, 68.5);
    assert.equal(single.direction, "insufficient_data");
  });

  it("calcula delta positivo y promedio filtrando solo la ventana de días", () => {
    const logs: WeightLog[] = [
      { id: createClientId(), weight_kg: 65.0, logged_at: "2026-12-01" }, // fuera de ventana de 7 días
      { id: createClientId(), weight_kg: 68.8, logged_at: "2026-12-28" },
      { id: createClientId(), weight_kg: 68.0, logged_at: "2026-12-21" },
      { id: createClientId(), weight_kg: 68.4, logged_at: "2026-12-25" },
    ];

    const trend = computeWeightTrend(logs, 7, "2026-12-28");

    assert.equal(trend.window_days, 7);
    assert.equal(trend.sample_count, 3);
    assert.equal(trend.first_weight_kg, 68);
    assert.equal(trend.latest_weight_kg, 68.8);
    assert.equal(trend.delta_kg, 0.8);
    assert.equal(trend.average_weight_kg, 68.4);
    assert.equal(trend.direction, "up");
  });

  it("detecta tendencia a la baja y estable correctamente", () => {
    const downLogs: WeightLog[] = [
      { id: createClientId(), weight_kg: 70.0, logged_at: "2026-12-20" },
      { id: createClientId(), weight_kg: 69.2, logged_at: "2026-12-27" },
    ];
    assert.equal(computeWeightTrend(downLogs, 14).direction, "down");

    const stableLogs: WeightLog[] = [
      { id: createClientId(), weight_kg: 70.0, logged_at: "2026-12-20" },
      { id: createClientId(), weight_kg: 70.02, logged_at: "2026-12-27" },
    ];
    assert.equal(computeWeightTrend(stableLogs, 14).direction, "stable");
  });
});
