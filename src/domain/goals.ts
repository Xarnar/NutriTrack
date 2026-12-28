import type { GoalConfig, GoalMode, MealLog, WaterLog, WeightLog } from "./types.ts";

const MS_PER_DAY = 86_400_000;

/**
 * Aviso explícito de que NutriTrack es una bitácora personal y no una herramienta clínica.
 */
export const NON_MEDICAL_NOTICE =
  "Seguimiento personal de hábitos alimenticios; no sustituye orientación médica ni nutricional profesional.";

export const GOAL_MODE_LABELS: Readonly<Record<GoalMode, string>> = {
  gain: "Subir de peso y masa muscular",
  maintain: "Mantener peso",
  lose: "Bajar de peso",
};

/**
 * Preset inicial de meta: subir de peso y masa muscular.
 */
export const DEFAULT_GOAL_PRESET: Readonly<Omit<GoalConfig, "id">> = {
  mode: "gain",
  daily_kcal_target: 2700,
  daily_protein_g_target: 140,
  daily_water_ml_target: 2500,
};

export interface DailySummary {
  date: string;
  goal_mode: GoalMode;
  consumed_kcal: number;
  consumed_protein_g: number;
  consumed_carbs_g: number;
  consumed_fat_g: number;
  consumed_water_ml: number;
  remaining_kcal: number;
  remaining_protein_g: number;
  remaining_water_ml: number;
  kcal_percent: number;
  protein_percent: number;
  water_percent: number;
  kcal_bar_percent: number;
  protein_bar_percent: number;
  water_bar_percent: number;
  meal_count: number;
  water_log_count: number;
  notice: string;
}

export type WeightTrendDirection = "up" | "down" | "stable" | "insufficient_data";

export interface WeightTrend {
  window_days: number;
  sample_count: number;
  first_weight_kg: number | null;
  latest_weight_kg: number | null;
  delta_kg: number | null;
  average_weight_kg: number | null;
  direction: WeightTrendDirection;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function extractIsoDate(value: string): string {
  return value.slice(0, 10);
}

function parseUtcDayMs(isoDateOrDatetime: string): number | null {
  const datePart = extractIsoDate(isoDateOrDatetime);
  const parts = datePart.split("-");
  if (parts.length !== 3) {
    return null;
  }
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  const ms = Date.UTC(year, month - 1, day);
  return Number.isFinite(ms) ? ms : null;
}

function computePercent(consumed: number, target: number): number {
  if (target <= 0) {
    return 0;
  }
  return Math.max(0, Math.round((consumed / target) * 100));
}

/**
 * Calcula el resumen diario de calorías, macros e hidratación para una fecha (AAAA-MM-DD).
 * Los porcentajes permiten superar 100% cuando se excede la meta, y se ofrecen
 * variantes acotadas (0..100) para barras de progreso.
 */
export function computeDailySummary(
  goal: Pick<
    GoalConfig,
    "mode" | "daily_kcal_target" | "daily_protein_g_target" | "daily_water_ml_target"
  >,
  meals: readonly MealLog[],
  waterLogs: readonly WaterLog[],
  dateISO: string
): DailySummary {
  const targetDate = extractIsoDate(dateISO);

  let consumedKcal = 0;
  let consumedProtein = 0;
  let consumedCarbs = 0;
  let consumedFat = 0;
  let mealCount = 0;

  for (const meal of meals) {
    if (extractIsoDate(meal.logged_at) !== targetDate) {
      continue;
    }
    consumedKcal += meal.kcal;
    consumedProtein += meal.protein_g;
    consumedCarbs += meal.carbs_g;
    consumedFat += meal.fat_g;
    mealCount += 1;
  }

  let consumedWater = 0;
  let waterLogCount = 0;

  for (const entry of waterLogs) {
    if (extractIsoDate(entry.logged_at) !== targetDate) {
      continue;
    }
    consumedWater += entry.amount_ml;
    waterLogCount += 1;
  }

  const roundedKcal = roundTo(consumedKcal, 1);
  const roundedProtein = roundTo(consumedProtein, 1);
  const roundedCarbs = roundTo(consumedCarbs, 1);
  const roundedFat = roundTo(consumedFat, 1);
  const roundedWater = Math.round(consumedWater);

  const kcalPercent = computePercent(roundedKcal, goal.daily_kcal_target);
  const proteinPercent = computePercent(roundedProtein, goal.daily_protein_g_target);
  const waterPercent = computePercent(roundedWater, goal.daily_water_ml_target);

  return {
    date: targetDate,
    goal_mode: goal.mode,
    consumed_kcal: roundedKcal,
    consumed_protein_g: roundedProtein,
    consumed_carbs_g: roundedCarbs,
    consumed_fat_g: roundedFat,
    consumed_water_ml: roundedWater,
    remaining_kcal: roundTo(Math.max(0, goal.daily_kcal_target - roundedKcal), 1),
    remaining_protein_g: roundTo(
      Math.max(0, goal.daily_protein_g_target - roundedProtein),
      1
    ),
    remaining_water_ml: Math.max(0, Math.round(goal.daily_water_ml_target - roundedWater)),
    kcal_percent: kcalPercent,
    protein_percent: proteinPercent,
    water_percent: waterPercent,
    kcal_bar_percent: Math.min(100, kcalPercent),
    protein_bar_percent: Math.min(100, proteinPercent),
    water_bar_percent: Math.min(100, waterPercent),
    meal_count: mealCount,
    water_log_count: waterLogCount,
    notice: NON_MEDICAL_NOTICE,
  };
}

/**
 * Calcula la tendencia de peso (delta y promedio simple) dentro de una ventana de días.
 * Si no se indica `referenceDateISO`, la ventana termina en el registro más reciente.
 */
export function computeWeightTrend(
  weightLogs: readonly WeightLog[],
  windowDays: number,
  referenceDateISO?: string
): WeightTrend {
  const safeWindowDays = Math.max(1, Math.floor(windowDays));

  const parsedLogs = weightLogs
    .map((log) => ({
      log,
      dayMs: parseUtcDayMs(log.logged_at),
      timestampMs: Date.parse(log.logged_at),
    }))
    .filter((entry): entry is { log: WeightLog; dayMs: number; timestampMs: number } => {
      return entry.dayMs !== null;
    })
    .sort((a, b) => {
      if (a.dayMs !== b.dayMs) {
        return a.dayMs - b.dayMs;
      }
      const timeA = Number.isFinite(a.timestampMs) ? a.timestampMs : a.dayMs;
      const timeB = Number.isFinite(b.timestampMs) ? b.timestampMs : b.dayMs;
      return timeA - timeB;
    });

  if (parsedLogs.length === 0) {
    return {
      window_days: safeWindowDays,
      sample_count: 0,
      first_weight_kg: null,
      latest_weight_kg: null,
      delta_kg: null,
      average_weight_kg: null,
      direction: "insufficient_data",
    };
  }

  const latestEntry = parsedLogs[parsedLogs.length - 1];
  const anchorMs =
    referenceDateISO !== undefined
      ? parseUtcDayMs(referenceDateISO)
      : (latestEntry?.dayMs ?? null);

  if (anchorMs === null) {
    return {
      window_days: safeWindowDays,
      sample_count: 0,
      first_weight_kg: null,
      latest_weight_kg: null,
      delta_kg: null,
      average_weight_kg: null,
      direction: "insufficient_data",
    };
  }

  const minMs = anchorMs - safeWindowDays * MS_PER_DAY;
  const inWindow = parsedLogs.filter(
    (entry) => entry.dayMs >= minMs && entry.dayMs <= anchorMs
  );

  if (inWindow.length === 0) {
    return {
      window_days: safeWindowDays,
      sample_count: 0,
      first_weight_kg: null,
      latest_weight_kg: null,
      delta_kg: null,
      average_weight_kg: null,
      direction: "insufficient_data",
    };
  }

  const firstWeight = inWindow[0]?.log.weight_kg ?? 0;
  const lastWeight = inWindow[inWindow.length - 1]?.log.weight_kg ?? 0;
  const sum = inWindow.reduce((acc, entry) => acc + entry.log.weight_kg, 0);
  const average = roundTo(sum / inWindow.length, 2);

  if (inWindow.length === 1) {
    return {
      window_days: safeWindowDays,
      sample_count: 1,
      first_weight_kg: roundTo(firstWeight, 2),
      latest_weight_kg: roundTo(lastWeight, 2),
      delta_kg: 0,
      average_weight_kg: average,
      direction: "insufficient_data",
    };
  }

  const delta = roundTo(lastWeight - firstWeight, 2);
  let direction: WeightTrendDirection = "stable";
  if (delta >= 0.05) {
    direction = "up";
  } else if (delta <= -0.05) {
    direction = "down";
  }

  return {
    window_days: safeWindowDays,
    sample_count: inWindow.length,
    first_weight_kg: roundTo(firstWeight, 2),
    latest_weight_kg: roundTo(lastWeight, 2),
    delta_kg: delta,
    average_weight_kg: average,
    direction,
  };
}
