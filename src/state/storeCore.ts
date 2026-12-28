import { DEFAULT_GOAL_PRESET } from "../domain/goals.ts";
import {
  convertQuantity,
  normalizeIngredientName,
  normalizeUnit,
} from "../domain/pantry.ts";
import {
  createBowelLogSchema,
  createClientId,
  createMealLogSchema,
  createMealPlanEntrySchema,
  createPantryItemSchema,
  createRecipeSchema,
  createWaterLogSchema,
  createWeightLogSchema,
  goalConfigSchema,
  mealPlanEntrySchema,
  pantryItemSchema,
  patchGoalConfigSchema,
  patchMealPlanEntrySchema,
  patchPantryItemSchema,
  patchRecipeSchema,
  recipeSchema,
  type PatchGoalConfigInput,
  type PatchMealPlanEntryInput,
  type PatchPantryItemInput,
  type PatchRecipeInput,
} from "../domain/schemas.ts";
import type { ShoppingListItem } from "../domain/shopping.ts";
import type {
  BowelLog,
  GoalConfig,
  MealLog,
  MealPlanEntry,
  MealPlanStatus,
  MealType,
  PantryItem,
  PantryItemStatus,
  Recipe,
  RecipeDifficulty,
  RecipeIngredient,
  RecipeStatus,
  WaterLog,
  WeightLog,
} from "../domain/types.ts";
import {
  enqueueOutboxOperation,
  type OutboxOperation,
} from "../data/outbox.ts";

export const STORAGE_KEYS = {
  goalConfig: "nutritrack:v1:goal_config",
  mealLogs: "nutritrack:v1:meal_logs",
  waterLogs: "nutritrack:v1:water_logs",
  bowelLogs: "nutritrack:v1:bowel_logs",
  weightLogs: "nutritrack:v1:weight_logs",
  pantryItems: "nutritrack:v1:pantry_items",
  recipes: "nutritrack:v1:recipes",
  mealPlanEntries: "nutritrack:v1:meal_plan_entries",
  checkedShoppingKeys: "nutritrack:v1:checked_shopping_keys",
  outboxQueue: "nutritrack:v1:outbox_queue",
} as const;

export interface NutriTrackDataState {
  goalConfig: GoalConfig;
  mealLogs: MealLog[];
  waterLogs: WaterLog[];
  bowelLogs: BowelLog[];
  weightLogs: WeightLog[];
  pantryItems: PantryItem[];
  recipes: Recipe[];
  mealPlanEntries: MealPlanEntry[];
  checkedShoppingKeys: string[];
  outboxQueue: OutboxOperation[];
}

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface StateTransition<T> {
  nextState: NutriTrackDataState;
  result: ActionResult<T>;
}

export interface AddMealLogInput {
  name: string;
  meal_type: MealType;
  kcal: number;
  protein_g: number;
  carbs_g?: number;
  fat_g?: number;
  recipe_id?: string;
  logged_at?: string;
  is_frequent?: boolean;
}

export interface AddPantryItemInput {
  name: string;
  quantity: number;
  unit: string;
  low_stock_threshold?: number;
  expires_at?: string;
  status?: PantryItemStatus;
}

export interface AddRecipeInput {
  name: string;
  description?: string;
  servings?: number;
  prep_minutes: number;
  difficulty?: RecipeDifficulty;
  meal_prep_friendly?: boolean;
  status?: RecipeStatus;
  ingredients: RecipeIngredient[];
  steps: string[];
  estimated_kcal: number;
  estimated_protein_g: number;
  last_cooked_at?: string;
}

export interface AddMealPlanEntryInput {
  planned_date: string;
  meal_slot: MealType;
  recipe_id: string;
  servings?: number;
  status?: MealPlanStatus;
}

export interface FrequentMealSuggestion {
  meal: MealLog;
  occurrences: number;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function pad3(value: number): string {
  return String(value).padStart(3, "0");
}

/**
 * Devuelve la fecha calendario local en formato AAAA-MM-DD.
 */
export function getLocalDateIso(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Devuelve una fecha y hora ISO 8601 con desplazamiento horario local.
 * Así `slice(0, 10)` coincide siempre con el día local del usuario y
 * sigue siendo un timestamp RFC 3339 válido para Postgres (`timestamptz`).
 */
export function toLocalIsoDateTime(date: Date = new Date()): string {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absOffset = Math.abs(offsetMinutes);
  const offsetHours = pad2(Math.floor(absOffset / 60));
  const offsetMins = pad2(absOffset % 60);

  return (
    `${getLocalDateIso(date)}T` +
    `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}.` +
    `${pad3(date.getMilliseconds())}${sign}${offsetHours}:${offsetMins}`
  );
}

function normalizeOptionalNote(note?: string): string | undefined {
  if (note === undefined) {
    return undefined;
  }
  const trimmed = note.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function formatZodIssues(issues: readonly { message: string }[]): string {
  return issues[0]?.message ?? "Revisa los datos ingresados.";
}

export function createInitialGoalConfig(id: string = createClientId()): GoalConfig {
  return {
    id,
    mode: DEFAULT_GOAL_PRESET.mode,
    daily_kcal_target: DEFAULT_GOAL_PRESET.daily_kcal_target,
    daily_protein_g_target: DEFAULT_GOAL_PRESET.daily_protein_g_target,
    daily_water_ml_target: DEFAULT_GOAL_PRESET.daily_water_ml_target,
  };
}

export function createEmptyState(
  goalConfig: GoalConfig = createInitialGoalConfig()
): NutriTrackDataState {
  return {
    goalConfig,
    mealLogs: [],
    waterLogs: [],
    bowelLogs: [],
    weightLogs: [],
    pantryItems: [],
    recipes: [],
    mealPlanEntries: [],
    checkedShoppingKeys: [],
    outboxQueue: [],
  };
}

export function applyAddWaterLog(
  state: NutriTrackDataState,
  amountMl: number,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<WaterLog> {
  const parsed = createWaterLogSchema.safeParse({
    amount_ml: amountMl,
    logged_at: nowIso,
  });

  if (!parsed.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsed.error.issues) },
    };
  }

  const created: WaterLog = parsed.data;
  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "water_logs",
    record_id: created.id,
    type: "upsert",
    payload: { ...created },
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      waterLogs: [created, ...state.waterLogs],
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: created },
  };
}

export function applyAddMealLog(
  state: NutriTrackDataState,
  input: AddMealLogInput,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<MealLog> {
  const parsed = createMealLogSchema.safeParse({
    ...input,
    logged_at: input.logged_at ?? nowIso,
  });

  if (!parsed.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsed.error.issues) },
    };
  }

  const created: MealLog = parsed.data;
  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "meal_logs",
    record_id: created.id,
    type: "upsert",
    payload: { ...created },
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      mealLogs: [created, ...state.mealLogs],
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: created },
  };
}

export function applyDuplicateMealLog(
  state: NutriTrackDataState,
  mealId: string,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<MealLog> {
  const source = state.mealLogs.find((item) => item.id === mealId);
  if (!source) {
    return {
      nextState: state,
      result: { ok: false, error: "No se encontró la comida que intentas repetir." },
    };
  }

  return applyAddMealLog(
    state,
    {
      name: source.name,
      meal_type: source.meal_type,
      kcal: source.kcal,
      protein_g: source.protein_g,
      carbs_g: source.carbs_g,
      fat_g: source.fat_g,
      recipe_id: source.recipe_id,
      is_frequent: source.is_frequent,
      logged_at: nowIso,
    },
    nowIso
  );
}

export function applyAddBowelLog(
  state: NutriTrackDataState,
  scale: number,
  note?: string,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<BowelLog> {
  const parsed = createBowelLogSchema.safeParse({
    scale,
    note: normalizeOptionalNote(note),
    logged_at: nowIso,
  });

  if (!parsed.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsed.error.issues) },
    };
  }

  const created: BowelLog = parsed.data;
  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "bowel_logs",
    record_id: created.id,
    type: "upsert",
    payload: { ...created },
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      bowelLogs: [created, ...state.bowelLogs],
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: created },
  };
}

export function applyAddWeightLog(
  state: NutriTrackDataState,
  weightKg: number,
  note?: string,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<WeightLog> {
  const parsed = createWeightLogSchema.safeParse({
    weight_kg: weightKg,
    note: normalizeOptionalNote(note),
    logged_at: nowIso,
  });

  if (!parsed.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsed.error.issues) },
    };
  }

  const created: WeightLog = parsed.data;
  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "weight_logs",
    record_id: created.id,
    type: "upsert",
    payload: { ...created },
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      weightLogs: [created, ...state.weightLogs],
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: created },
  };
}

export function applyUpdateGoalConfig(
  state: NutriTrackDataState,
  patch: PatchGoalConfigInput,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<GoalConfig> {
  const parsedPatch = patchGoalConfigSchema.safeParse(patch);
  if (!parsedPatch.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsedPatch.error.issues) },
    };
  }

  const validPatch = parsedPatch.data;
  const candidate: GoalConfig = {
    id: state.goalConfig.id,
    mode: validPatch.mode ?? state.goalConfig.mode,
    daily_kcal_target:
      validPatch.daily_kcal_target ?? state.goalConfig.daily_kcal_target,
    daily_protein_g_target:
      validPatch.daily_protein_g_target ?? state.goalConfig.daily_protein_g_target,
    daily_water_ml_target:
      validPatch.daily_water_ml_target ?? state.goalConfig.daily_water_ml_target,
  };

  if (validPatch.target_weight_kg === undefined) {
    if (state.goalConfig.target_weight_kg !== undefined) {
      candidate.target_weight_kg = state.goalConfig.target_weight_kg;
    }
  } else if (validPatch.target_weight_kg !== null) {
    candidate.target_weight_kg = validPatch.target_weight_kg;
  }

  const parsedGoal = goalConfigSchema.safeParse(candidate);
  if (!parsedGoal.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsedGoal.error.issues) },
    };
  }

  const updatedGoal: GoalConfig = parsedGoal.data;
  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "goal_configs",
    record_id: updatedGoal.id,
    type: "upsert",
    payload: {
      ...updatedGoal,
      target_weight_kg: updatedGoal.target_weight_kg ?? null,
    },
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      goalConfig: updatedGoal,
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: updatedGoal },
  };
}

export function applyDeleteMealLog(
  state: NutriTrackDataState,
  id: string,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<void> {
  const exists = state.mealLogs.some((item) => item.id === id);
  if (!exists) {
    return {
      nextState: state,
      result: { ok: false, error: "No se encontró el registro de comida." },
    };
  }

  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "meal_logs",
    record_id: id,
    type: "delete",
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      mealLogs: state.mealLogs.filter((item) => item.id !== id),
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: undefined },
  };
}

export function applyDeleteWaterLog(
  state: NutriTrackDataState,
  id: string,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<void> {
  const exists = state.waterLogs.some((item) => item.id === id);
  if (!exists) {
    return {
      nextState: state,
      result: { ok: false, error: "No se encontró el registro de agua." },
    };
  }

  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "water_logs",
    record_id: id,
    type: "delete",
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      waterLogs: state.waterLogs.filter((item) => item.id !== id),
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: undefined },
  };
}

export function applyDeleteBowelLog(
  state: NutriTrackDataState,
  id: string,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<void> {
  const exists = state.bowelLogs.some((item) => item.id === id);
  if (!exists) {
    return {
      nextState: state,
      result: { ok: false, error: "No se encontró el registro de deposición." },
    };
  }

  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "bowel_logs",
    record_id: id,
    type: "delete",
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      bowelLogs: state.bowelLogs.filter((item) => item.id !== id),
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: undefined },
  };
}

export function applyDeleteWeightLog(
  state: NutriTrackDataState,
  id: string,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<void> {
  const exists = state.weightLogs.some((item) => item.id === id);
  if (!exists) {
    return {
      nextState: state,
      result: { ok: false, error: "No se encontró el registro de peso." },
    };
  }

  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "weight_logs",
    record_id: id,
    type: "delete",
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      weightLogs: state.weightLogs.filter((item) => item.id !== id),
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: undefined },
  };
}

/**
 * Devuelve comidas frecuentes y recientes deduplicadas por nombre + macros,
 * priorizando las marcadas como frecuentes y las más repetidas/recientes.
 */
export function getFrequentMeals(
  mealLogs: readonly MealLog[],
  limit = 6
): FrequentMealSuggestion[] {
  const groups = new Map<string, FrequentMealSuggestion>();

  for (const meal of mealLogs) {
    const key = `${meal.name.trim().toLowerCase()}|${meal.kcal}|${meal.protein_g}`;
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, { meal, occurrences: 1 });
    } else {
      const newerMeal =
        meal.logged_at > existing.meal.logged_at ? meal : existing.meal;
      const mergedMeal: MealLog = {
        ...newerMeal,
        is_frequent: existing.meal.is_frequent || meal.is_frequent,
      };
      groups.set(key, {
        meal: mergedMeal,
        occurrences: existing.occurrences + 1,
      });
    }
  }

  return Array.from(groups.values())
    .sort((a, b) => {
      if (a.meal.is_frequent !== b.meal.is_frequent) {
        return a.meal.is_frequent ? -1 : 1;
      }
      if (b.occurrences !== a.occurrences) {
        return b.occurrences - a.occurrences;
      }
      return b.meal.logged_at.localeCompare(a.meal.logged_at);
    })
    .slice(0, Math.max(1, limit));
}

// ---------------------------------------------------------------------------
// Despensa (pantry_items)
// ---------------------------------------------------------------------------

function derivePantryStatus(
  quantity: number,
  lowStockThreshold: number,
  currentStatus?: PantryItemStatus
): PantryItemStatus {
  if (currentStatus === "archived") {
    return "archived";
  }
  if (quantity <= 0) {
    return "out";
  }
  if (quantity <= lowStockThreshold) {
    return "low";
  }
  return "available";
}

function normalizeOptionalDate(value?: string): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function applyAddPantryItem(
  state: NutriTrackDataState,
  input: AddPantryItemInput,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<PantryItem> {
  const threshold = input.low_stock_threshold ?? 0;
  const derivedStatus =
    input.status ?? derivePantryStatus(input.quantity, threshold);

  const parsed = createPantryItemSchema.safeParse({
    ...input,
    low_stock_threshold: threshold,
    expires_at: normalizeOptionalDate(input.expires_at),
    status: derivedStatus,
  });

  if (!parsed.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsed.error.issues) },
    };
  }

  const created: PantryItem = parsed.data;
  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "pantry_items",
    record_id: created.id,
    type: "upsert",
    payload: {
      ...created,
      expires_at: created.expires_at ?? null,
    },
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      pantryItems: [created, ...state.pantryItems],
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: created },
  };
}

export function applyUpdatePantryItem(
  state: NutriTrackDataState,
  id: string,
  patch: PatchPantryItemInput,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<PantryItem> {
  const existing = state.pantryItems.find((item) => item.id === id);
  if (!existing) {
    return {
      nextState: state,
      result: { ok: false, error: "No se encontró el producto en la despensa." },
    };
  }

  const parsedPatch = patchPantryItemSchema.safeParse(patch);
  if (!parsedPatch.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsedPatch.error.issues) },
    };
  }

  const validPatch = parsedPatch.data;
  const nextQuantity = validPatch.quantity ?? existing.quantity;
  const nextThreshold =
    validPatch.low_stock_threshold ?? existing.low_stock_threshold;
  const nextStatus =
    validPatch.status ??
    derivePantryStatus(nextQuantity, nextThreshold, existing.status);

  const candidate: PantryItem = {
    id: existing.id,
    name: validPatch.name ?? existing.name,
    quantity: nextQuantity,
    unit: validPatch.unit ?? existing.unit,
    low_stock_threshold: nextThreshold,
    status: nextStatus,
  };

  if (validPatch.expires_at === undefined) {
    if (existing.expires_at !== undefined) {
      candidate.expires_at = existing.expires_at;
    }
  } else if (validPatch.expires_at !== null) {
    candidate.expires_at = validPatch.expires_at;
  }

  const parsedItem = pantryItemSchema.safeParse(candidate);
  if (!parsedItem.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsedItem.error.issues) },
    };
  }

  const updated: PantryItem = parsedItem.data;
  const outboxPayload: Record<string, unknown> = { ...validPatch };
  if (validPatch.status === undefined && updated.status !== existing.status) {
    outboxPayload.status = updated.status;
  }

  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "pantry_items",
    record_id: updated.id,
    type: "patch",
    payload: outboxPayload,
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      pantryItems: state.pantryItems.map((item) =>
        item.id === updated.id ? updated : item
      ),
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: updated },
  };
}

export function applyDeletePantryItem(
  state: NutriTrackDataState,
  id: string,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<void> {
  const exists = state.pantryItems.some((item) => item.id === id);
  if (!exists) {
    return {
      nextState: state,
      result: { ok: false, error: "No se encontró el producto en la despensa." },
    };
  }

  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "pantry_items",
    record_id: id,
    type: "delete",
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      pantryItems: state.pantryItems.filter((item) => item.id !== id),
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: undefined },
  };
}

// ---------------------------------------------------------------------------
// Recetas (recipes)
// ---------------------------------------------------------------------------

export function applyAddRecipe(
  state: NutriTrackDataState,
  input: AddRecipeInput,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<Recipe> {
  const parsed = createRecipeSchema.safeParse({
    ...input,
    last_cooked_at: normalizeOptionalDate(input.last_cooked_at),
  });

  if (!parsed.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsed.error.issues) },
    };
  }

  const created: Recipe = parsed.data;
  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "recipes",
    record_id: created.id,
    type: "upsert",
    payload: {
      ...created,
      last_cooked_at: created.last_cooked_at ?? null,
    },
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      recipes: [created, ...state.recipes],
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: created },
  };
}

export function applyUpdateRecipe(
  state: NutriTrackDataState,
  id: string,
  patch: PatchRecipeInput,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<Recipe> {
  const existing = state.recipes.find((item) => item.id === id);
  if (!existing) {
    return {
      nextState: state,
      result: { ok: false, error: "No se encontró la receta." },
    };
  }

  const parsedPatch = patchRecipeSchema.safeParse(patch);
  if (!parsedPatch.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsedPatch.error.issues) },
    };
  }

  const validPatch = parsedPatch.data;
  const candidate: Recipe = {
    id: existing.id,
    name: validPatch.name ?? existing.name,
    description: validPatch.description ?? existing.description,
    servings: validPatch.servings ?? existing.servings,
    prep_minutes: validPatch.prep_minutes ?? existing.prep_minutes,
    difficulty: validPatch.difficulty ?? existing.difficulty,
    meal_prep_friendly:
      validPatch.meal_prep_friendly ?? existing.meal_prep_friendly,
    status: validPatch.status ?? existing.status,
    ingredients: validPatch.ingredients ?? existing.ingredients,
    steps: validPatch.steps ?? existing.steps,
    estimated_kcal: validPatch.estimated_kcal ?? existing.estimated_kcal,
    estimated_protein_g:
      validPatch.estimated_protein_g ?? existing.estimated_protein_g,
  };

  if (validPatch.last_cooked_at === undefined) {
    if (existing.last_cooked_at !== undefined) {
      candidate.last_cooked_at = existing.last_cooked_at;
    }
  } else if (validPatch.last_cooked_at !== null) {
    candidate.last_cooked_at = validPatch.last_cooked_at;
  }

  const parsedRecipe = recipeSchema.safeParse(candidate);
  if (!parsedRecipe.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsedRecipe.error.issues) },
    };
  }

  const updated: Recipe = parsedRecipe.data;
  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "recipes",
    record_id: updated.id,
    type: "patch",
    payload: { ...validPatch },
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      recipes: state.recipes.map((item) =>
        item.id === updated.id ? updated : item
      ),
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: updated },
  };
}

export function applyMarkRecipeCooked(
  state: NutriTrackDataState,
  id: string,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<Recipe> {
  return applyUpdateRecipe(state, id, { last_cooked_at: nowIso }, nowIso);
}

export function applyDeleteRecipe(
  state: NutriTrackDataState,
  id: string,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<void> {
  const exists = state.recipes.some((item) => item.id === id);
  if (!exists) {
    return {
      nextState: state,
      result: { ok: false, error: "No se encontró la receta." },
    };
  }

  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "recipes",
    record_id: id,
    type: "delete",
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      recipes: state.recipes.filter((item) => item.id !== id),
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: undefined },
  };
}

// ---------------------------------------------------------------------------
// Plan de comidas (meal_plan_entries)
// ---------------------------------------------------------------------------

export function applyAddMealPlanEntry(
  state: NutriTrackDataState,
  input: AddMealPlanEntryInput,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<MealPlanEntry> {
  const recipeExists = state.recipes.some((item) => item.id === input.recipe_id);
  if (!recipeExists) {
    return {
      nextState: state,
      result: {
        ok: false,
        error: "La receta seleccionada ya no existe en tu recetario.",
      },
    };
  }

  const parsed = createMealPlanEntrySchema.safeParse(input);
  if (!parsed.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsed.error.issues) },
    };
  }

  const created: MealPlanEntry = parsed.data;
  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "meal_plan_entries",
    record_id: created.id,
    type: "upsert",
    payload: { ...created },
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      mealPlanEntries: [created, ...state.mealPlanEntries],
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: created },
  };
}

export function applyUpdateMealPlanEntry(
  state: NutriTrackDataState,
  id: string,
  patch: PatchMealPlanEntryInput,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<MealPlanEntry> {
  const existing = state.mealPlanEntries.find((item) => item.id === id);
  if (!existing) {
    return {
      nextState: state,
      result: { ok: false, error: "No se encontró la comida planificada." },
    };
  }

  const parsedPatch = patchMealPlanEntrySchema.safeParse(patch);
  if (!parsedPatch.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsedPatch.error.issues) },
    };
  }

  const validPatch = parsedPatch.data;
  if (
    validPatch.recipe_id !== undefined &&
    !state.recipes.some((item) => item.id === validPatch.recipe_id)
  ) {
    return {
      nextState: state,
      result: {
        ok: false,
        error: "La receta seleccionada ya no existe en tu recetario.",
      },
    };
  }

  const candidate: MealPlanEntry = {
    id: existing.id,
    planned_date: validPatch.planned_date ?? existing.planned_date,
    meal_slot: validPatch.meal_slot ?? existing.meal_slot,
    recipe_id: validPatch.recipe_id ?? existing.recipe_id,
    servings: validPatch.servings ?? existing.servings,
    status: validPatch.status ?? existing.status,
  };

  const parsedEntry = mealPlanEntrySchema.safeParse(candidate);
  if (!parsedEntry.success) {
    return {
      nextState: state,
      result: { ok: false, error: formatZodIssues(parsedEntry.error.issues) },
    };
  }

  const updated: MealPlanEntry = parsedEntry.data;
  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "meal_plan_entries",
    record_id: updated.id,
    type: "patch",
    payload: { ...validPatch },
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      mealPlanEntries: state.mealPlanEntries.map((item) =>
        item.id === updated.id ? updated : item
      ),
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: updated },
  };
}

export function applyDeleteMealPlanEntry(
  state: NutriTrackDataState,
  id: string,
  nowIso: string = toLocalIsoDateTime()
): StateTransition<void> {
  const exists = state.mealPlanEntries.some((item) => item.id === id);
  if (!exists) {
    return {
      nextState: state,
      result: { ok: false, error: "No se encontró la comida planificada." },
    };
  }

  const nextOutbox = enqueueOutboxOperation(state.outboxQueue, {
    entity: "meal_plan_entries",
    record_id: id,
    type: "delete",
    created_at: nowIso,
  });

  return {
    nextState: {
      ...state,
      mealPlanEntries: state.mealPlanEntries.filter((item) => item.id !== id),
      outboxQueue: nextOutbox,
    },
    result: { ok: true, data: undefined },
  };
}

// ---------------------------------------------------------------------------
// Compras (estado local offline de supermercado)
// ---------------------------------------------------------------------------

export function getShoppingItemKey(normalizedName: string, unit: string): string {
  return `${normalizeIngredientName(normalizedName)}::${normalizeUnit(unit)}`;
}

export function applyToggleShoppingKey(
  state: NutriTrackDataState,
  shoppingKey: string
): StateTransition<string[]> {
  const trimmed = shoppingKey.trim();
  if (trimmed.length === 0) {
    return {
      nextState: state,
      result: { ok: false, error: "Clave de artículo inválida." },
    };
  }

  const exists = state.checkedShoppingKeys.includes(trimmed);
  const nextKeys = exists
    ? state.checkedShoppingKeys.filter((item) => item !== trimmed)
    : [...state.checkedShoppingKeys, trimmed];

  return {
    nextState: {
      ...state,
      checkedShoppingKeys: nextKeys,
    },
    result: { ok: true, data: nextKeys },
  };
}

export function applyClearCheckedShoppingKeys(
  state: NutriTrackDataState
): StateTransition<string[]> {
  return {
    nextState: {
      ...state,
      checkedShoppingKeys: [],
    },
    result: { ok: true, data: [] },
  };
}

/**
 * Traslada los artículos marcados como comprados a la despensa local:
 * si existe un producto activo con el mismo nombre normalizado y unidad convertible,
 * suma la cantidad comprada; de lo contrario crea un nuevo producto.
 */
export function applyMoveCheckedShoppingToPantry(
  state: NutriTrackDataState,
  checkedItems: readonly ShoppingListItem[],
  nowIso: string = toLocalIsoDateTime()
): StateTransition<number> {
  if (checkedItems.length === 0) {
    return {
      nextState: state,
      result: { ok: false, error: "Marca al menos un artículo antes de pasarlo a despensa." },
    };
  }

  let workingState = state;
  let movedCount = 0;
  const movedKeys = new Set<string>();

  for (const shoppingItem of checkedItems) {
    if (shoppingItem.missing_quantity <= 0) {
      continue;
    }

    const existing = workingState.pantryItems.find((pantryItem) => {
      if (pantryItem.status === "archived") {
        return false;
      }
      if (normalizeIngredientName(pantryItem.name) !== shoppingItem.normalized_name) {
        return false;
      }
      return (
        convertQuantity(shoppingItem.missing_quantity, shoppingItem.unit, pantryItem.unit) !==
        null
      );
    });

    if (existing) {
      const convertedToAdd = convertQuantity(
        shoppingItem.missing_quantity,
        shoppingItem.unit,
        existing.unit
      );
      if (convertedToAdd !== null) {
        const nextQty = Math.round((existing.quantity + convertedToAdd) * 100) / 100;
        const updated = applyUpdatePantryItem(
          workingState,
          existing.id,
          { quantity: nextQty },
          nowIso
        );
        if (updated.result.ok) {
          workingState = updated.nextState;
          movedCount += 1;
          movedKeys.add(getShoppingItemKey(shoppingItem.normalized_name, shoppingItem.unit));
        }
      }
    } else {
      const created = applyAddPantryItem(
        workingState,
        {
          name: shoppingItem.name,
          quantity: shoppingItem.missing_quantity,
          unit: shoppingItem.unit,
          low_stock_threshold: 0,
        },
        nowIso
      );
      if (created.result.ok) {
        workingState = created.nextState;
        movedCount += 1;
        movedKeys.add(getShoppingItemKey(shoppingItem.normalized_name, shoppingItem.unit));
      }
    }
  }

  if (movedCount === 0) {
    return {
      nextState: state,
      result: { ok: false, error: "No se pudieron mover los artículos seleccionados." },
    };
  }

  return {
    nextState: {
      ...workingState,
      checkedShoppingKeys: workingState.checkedShoppingKeys.filter(
        (key) => !movedKeys.has(key)
      ),
    },
    result: { ok: true, data: movedCount },
  };
}
