import { z } from "zod";
import {
  GOAL_MODES,
  MEAL_PLAN_STATUSES,
  MEAL_TYPES,
  PANTRY_ITEM_STATUSES,
  RECIPE_DIFFICULTIES,
  RECIPE_STATUSES,
} from "./types.ts";

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

let customClientIdGenerator: (() => string) | null = null;

/**
 * Registra un generador personalizado de UUID v4 (por ejemplo `expo-crypto` en Android/iOS)
 * manteniendo el módulo de dominio libre de dependencias nativas.
 */
export function registerClientIdGenerator(fn: () => string): void {
  customClientIdGenerator = fn;
}

/**
 * Limpia el generador personalizado de UUID v4 para restaurar Web Crypto (útil en pruebas).
 */
export function resetClientIdGenerator(): void {
  customClientIdGenerator = null;
}

/**
 * Genera un UUID v4 estable en cliente usando el generador registrado si existe,
 * o Web Crypto (`randomUUID`) con fallback seguro sobre `getRandomValues` siguiendo RFC 4122.
 */
export function createClientId(): string {
  if (customClientIdGenerator) {
    return customClientIdGenerator();
  }

  const cryptoApi = globalThis.crypto;

  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }

  if (cryptoApi && typeof cryptoApi.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    cryptoApi.getRandomValues(bytes);

    // Establecer versión 4 y variante RFC 4122.
    bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
    bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
    return [
      hex.slice(0, 4).join(""),
      hex.slice(4, 6).join(""),
      hex.slice(6, 8).join(""),
      hex.slice(8, 10).join(""),
      hex.slice(10, 16).join(""),
    ].join("-");
  }

  throw new Error(
    "No hay un generador criptográfico seguro disponible para crear identificadores UUID v4."
  );
}

/**
 * Valida una fecha calendario real en formato YYYY-MM-DD.
 */
function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Valida fecha ISO (YYYY-MM-DD) o timestamp ISO completo.
 */
function isValidIsoDateOrDatetime(value: string): boolean {
  if (ISO_DATE_REGEX.test(value)) {
    return isValidIsoDate(value);
  }
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && value.includes("T");
}

function hasAtLeastOneDefinedField(data: Record<string, unknown>): boolean {
  return Object.values(data).some((value) => value !== undefined);
}

export const uuidV4Schema = z
  .string({ error: "El identificador debe ser una cadena de texto." })
  .regex(UUID_V4_REGEX, { error: "El identificador debe ser un UUID v4 válido." });

export const isoDateSchema = z
  .string({ error: "La fecha debe ser una cadena de texto." })
  .refine(isValidIsoDate, {
    error: "La fecha debe tener el formato válido AAAA-MM-DD.",
  });

export const isoDateTimeSchema = z
  .string({ error: "La fecha y hora debe ser una cadena de texto." })
  .refine(isValidIsoDateOrDatetime, {
    error: "La fecha y hora debe estar en formato ISO válido.",
  });

const trimmedNameSchema = z
  .string({ error: "El nombre es obligatorio." })
  .trim()
  .min(1, { error: "El nombre no puede estar vacío." })
  .max(120, { error: "El nombre no puede superar los 120 caracteres." });

const trimmedUnitSchema = z
  .string({ error: "La unidad de medida es obligatoria." })
  .trim()
  .min(1, { error: "La unidad de medida no puede estar vacía." })
  .max(32, { error: "La unidad de medida no puede superar los 32 caracteres." });

const optionalNoteSchema = z
  .string({ error: "La nota debe ser texto." })
  .trim()
  .max(400, { error: "La nota no puede superar los 400 caracteres." })
  .optional();

// ---------------------------------------------------------------------------
// GoalConfig
// ---------------------------------------------------------------------------

export const goalModeSchema = z.enum(GOAL_MODES, {
  error: "El modo de meta debe ser subir, mantener o bajar.",
});

export const goalConfigSchema = z.object({
  id: uuidV4Schema,
  mode: goalModeSchema,
  daily_kcal_target: z
    .number({ error: "Las calorías diarias objetivo deben ser un número." })
    .min(800, { error: "La meta de calorías diarias debe ser al menos 800 kcal." })
    .max(10000, { error: "La meta de calorías diarias no puede superar 10000 kcal." }),
  daily_protein_g_target: z
    .number({ error: "La proteína diaria objetivo debe ser un número." })
    .min(20, { error: "La meta de proteína diaria debe ser al menos 20 g." })
    .max(500, { error: "La meta de proteína diaria no puede superar 500 g." }),
  daily_water_ml_target: z
    .number({ error: "La meta de agua diaria debe ser un número." })
    .min(500, { error: "La meta de agua diaria debe ser al menos 500 ml." })
    .max(10000, { error: "La meta de agua diaria no puede superar 10000 ml." }),
  target_weight_kg: z
    .number({ error: "El peso objetivo debe ser un número." })
    .min(25, { error: "El peso objetivo debe ser al menos 25 kg." })
    .max(300, { error: "El peso objetivo no puede superar 300 kg." })
    .optional(),
});

export const createGoalConfigSchema = z.object({
  id: uuidV4Schema.default(() => createClientId()),
  mode: goalModeSchema.default("gain"),
  daily_kcal_target: goalConfigSchema.shape.daily_kcal_target,
  daily_protein_g_target: goalConfigSchema.shape.daily_protein_g_target,
  daily_water_ml_target: goalConfigSchema.shape.daily_water_ml_target,
  target_weight_kg: goalConfigSchema.shape.target_weight_kg,
});

// Esquema PATCH explícito SIN .default(...) (regla crítica de Zod v4).
export const patchGoalConfigSchema = z
  .object({
    mode: goalModeSchema.optional(),
    daily_kcal_target: goalConfigSchema.shape.daily_kcal_target.optional(),
    daily_protein_g_target: goalConfigSchema.shape.daily_protein_g_target.optional(),
    daily_water_ml_target: goalConfigSchema.shape.daily_water_ml_target.optional(),
    target_weight_kg: goalConfigSchema.shape.target_weight_kg.nullable().optional(),
  })
  .refine(hasAtLeastOneDefinedField, {
    error: "Debes proporcionar al menos un campo para actualizar la meta.",
  });

// ---------------------------------------------------------------------------
// MealLog
// ---------------------------------------------------------------------------

export const mealTypeSchema = z.enum(MEAL_TYPES, {
  error: "El tipo de comida no es válido.",
});

export const mealLogSchema = z.object({
  id: uuidV4Schema,
  name: trimmedNameSchema,
  meal_type: mealTypeSchema,
  kcal: z
    .number({ error: "Las calorías deben ser un número." })
    .min(0, { error: "Las calorías no pueden ser negativas." })
    .max(10000, { error: "Las calorías superan el límite permitido." }),
  protein_g: z
    .number({ error: "La proteína debe ser un número." })
    .min(0, { error: "La proteína no puede ser negativa." })
    .max(500, { error: "La proteína supera el límite permitido." }),
  carbs_g: z
    .number({ error: "Los carbohidratos deben ser un número." })
    .min(0, { error: "Los carbohidratos no pueden ser negativos." })
    .max(1000, { error: "Los carbohidratos superan el límite permitido." }),
  fat_g: z
    .number({ error: "Las grasas deben ser un número." })
    .min(0, { error: "Las grasas no pueden ser negativas." })
    .max(500, { error: "Las grasas superan el límite permitido." }),
  recipe_id: uuidV4Schema.optional(),
  logged_at: isoDateTimeSchema,
  is_frequent: z.boolean({ error: "El indicador de comida frecuente debe ser booleano." }),
});

export const createMealLogSchema = z.object({
  id: uuidV4Schema.default(() => createClientId()),
  name: trimmedNameSchema,
  meal_type: mealTypeSchema,
  kcal: mealLogSchema.shape.kcal,
  protein_g: mealLogSchema.shape.protein_g,
  carbs_g: mealLogSchema.shape.carbs_g.default(0),
  fat_g: mealLogSchema.shape.fat_g.default(0),
  recipe_id: uuidV4Schema.optional(),
  logged_at: isoDateTimeSchema,
  is_frequent: z.boolean().default(false),
});

export const patchMealLogSchema = z
  .object({
    name: trimmedNameSchema.optional(),
    meal_type: mealTypeSchema.optional(),
    kcal: mealLogSchema.shape.kcal.optional(),
    protein_g: mealLogSchema.shape.protein_g.optional(),
    carbs_g: mealLogSchema.shape.carbs_g.optional(),
    fat_g: mealLogSchema.shape.fat_g.optional(),
    recipe_id: uuidV4Schema.nullable().optional(),
    logged_at: isoDateTimeSchema.optional(),
    is_frequent: z.boolean().optional(),
  })
  .refine(hasAtLeastOneDefinedField, {
    error: "Debes proporcionar al menos un campo para actualizar el registro de comida.",
  });

// ---------------------------------------------------------------------------
// WaterLog
// ---------------------------------------------------------------------------

export const waterLogSchema = z.object({
  id: uuidV4Schema,
  amount_ml: z
    .number({ error: "La cantidad de agua debe ser un número." })
    .int({ error: "La cantidad de agua debe ser un número entero en mililitros." })
    .min(1, { error: "La cantidad de agua debe ser mayor a 0 ml." })
    .max(5000, { error: "La cantidad de agua por registro no puede superar 5000 ml." }),
  logged_at: isoDateTimeSchema,
});

export const createWaterLogSchema = z.object({
  id: uuidV4Schema.default(() => createClientId()),
  amount_ml: waterLogSchema.shape.amount_ml,
  logged_at: isoDateTimeSchema,
});

export const patchWaterLogSchema = z
  .object({
    amount_ml: waterLogSchema.shape.amount_ml.optional(),
    logged_at: isoDateTimeSchema.optional(),
  })
  .refine(hasAtLeastOneDefinedField, {
    error: "Debes proporcionar al menos un campo para actualizar el registro de agua.",
  });

// ---------------------------------------------------------------------------
// BowelLog
// ---------------------------------------------------------------------------

export const bowelLogSchema = z.object({
  id: uuidV4Schema,
  scale: z
    .number({ error: "La escala debe ser un número entero del 1 al 7." })
    .int({ error: "La escala debe ser un número entero del 1 al 7." })
    .min(1, { error: "La escala mínima permitida es 1." })
    .max(7, { error: "La escala máxima permitida es 7." }),
  note: optionalNoteSchema,
  logged_at: isoDateTimeSchema,
});

export const createBowelLogSchema = z.object({
  id: uuidV4Schema.default(() => createClientId()),
  scale: bowelLogSchema.shape.scale,
  note: optionalNoteSchema,
  logged_at: isoDateTimeSchema,
});

export const patchBowelLogSchema = z
  .object({
    scale: bowelLogSchema.shape.scale.optional(),
    note: z.string().trim().max(400, { error: "La nota no puede superar los 400 caracteres." }).nullable().optional(),
    logged_at: isoDateTimeSchema.optional(),
  })
  .refine(hasAtLeastOneDefinedField, {
    error: "Debes proporcionar al menos un campo para actualizar el registro de deposición.",
  });

// ---------------------------------------------------------------------------
// WeightLog
// ---------------------------------------------------------------------------

export const weightLogSchema = z.object({
  id: uuidV4Schema,
  weight_kg: z
    .number({ error: "El peso debe ser un número." })
    .min(25, { error: "El peso registrado debe ser al menos 25 kg." })
    .max(300, { error: "El peso registrado no puede superar 300 kg." }),
  note: optionalNoteSchema,
  logged_at: isoDateTimeSchema,
});

export const createWeightLogSchema = z.object({
  id: uuidV4Schema.default(() => createClientId()),
  weight_kg: weightLogSchema.shape.weight_kg,
  note: optionalNoteSchema,
  logged_at: isoDateTimeSchema,
});

export const patchWeightLogSchema = z
  .object({
    weight_kg: weightLogSchema.shape.weight_kg.optional(),
    note: z.string().trim().max(400, { error: "La nota no puede superar los 400 caracteres." }).nullable().optional(),
    logged_at: isoDateTimeSchema.optional(),
  })
  .refine(hasAtLeastOneDefinedField, {
    error: "Debes proporcionar al menos un campo para actualizar el registro de peso.",
  });

// ---------------------------------------------------------------------------
// PantryItem
// ---------------------------------------------------------------------------

export const pantryItemStatusSchema = z.enum(PANTRY_ITEM_STATUSES, {
  error: "El estado del producto en despensa no es válido.",
});

export const pantryItemSchema = z.object({
  id: uuidV4Schema,
  name: trimmedNameSchema,
  quantity: z
    .number({ error: "La cantidad debe ser un número." })
    .min(0, { error: "La cantidad no puede ser negativa." }),
  unit: trimmedUnitSchema,
  low_stock_threshold: z
    .number({ error: "El umbral de stock bajo debe ser un número." })
    .min(0, { error: "El umbral de stock bajo no puede ser negativo." }),
  expires_at: isoDateTimeSchema.optional(),
  status: pantryItemStatusSchema,
});

export const createPantryItemSchema = z.object({
  id: uuidV4Schema.default(() => createClientId()),
  name: trimmedNameSchema,
  quantity: pantryItemSchema.shape.quantity,
  unit: trimmedUnitSchema,
  low_stock_threshold: pantryItemSchema.shape.low_stock_threshold.default(0),
  expires_at: isoDateTimeSchema.optional(),
  status: pantryItemStatusSchema.default("available"),
});

export const patchPantryItemSchema = z
  .object({
    name: trimmedNameSchema.optional(),
    quantity: pantryItemSchema.shape.quantity.optional(),
    unit: trimmedUnitSchema.optional(),
    low_stock_threshold: pantryItemSchema.shape.low_stock_threshold.optional(),
    expires_at: isoDateTimeSchema.nullable().optional(),
    status: pantryItemStatusSchema.optional(),
  })
  .refine(hasAtLeastOneDefinedField, {
    error: "Debes proporcionar al menos un campo para actualizar el producto de despensa.",
  });

// ---------------------------------------------------------------------------
// Recipe
// ---------------------------------------------------------------------------

export const recipeDifficultySchema = z.enum(RECIPE_DIFFICULTIES, {
  error: "La dificultad debe ser rápida, media o elaborada.",
});

export const recipeStatusSchema = z.enum(RECIPE_STATUSES, {
  error: "El estado de la receta no es válido.",
});

export const recipeIngredientSchema = z.object({
  name: trimmedNameSchema,
  quantity: z
    .number({ error: "La cantidad del ingrediente debe ser un número." })
    .positive({ error: "La cantidad del ingrediente debe ser mayor que cero." }),
  unit: trimmedUnitSchema,
});

export const recipeSchema = z.object({
  id: uuidV4Schema,
  name: trimmedNameSchema,
  description: z
    .string({ error: "La descripción debe ser texto." })
    .trim()
    .max(500, { error: "La descripción no puede superar los 500 caracteres." }),
  servings: z
    .number({ error: "Las porciones deben ser un número." })
    .positive({ error: "Las porciones deben ser mayores que cero." })
    .max(50, { error: "Las porciones no pueden superar 50." }),
  prep_minutes: z
    .number({ error: "El tiempo de preparación debe ser un número." })
    .int({ error: "El tiempo de preparación debe ser un número entero en minutos." })
    .min(1, { error: "El tiempo de preparación debe ser de al menos 1 minuto." })
    .max(720, { error: "El tiempo de preparación no puede superar 720 minutos." }),
  difficulty: recipeDifficultySchema,
  meal_prep_friendly: z.boolean({
    error: "El indicador de apta para meal prep debe ser booleano.",
  }),
  status: recipeStatusSchema,
  ingredients: z
    .array(recipeIngredientSchema, { error: "Los ingredientes deben ser una lista." })
    .min(1, { error: "La receta debe incluir al menos un ingrediente." }),
  steps: z
    .array(
      z
        .string({ error: "Cada paso debe ser texto." })
        .trim()
        .min(1, { error: "Los pasos de preparación no pueden estar vacíos." })
        .max(500, { error: "Cada paso no puede superar los 500 caracteres." }),
      { error: "Los pasos deben ser una lista." }
    )
    .min(1, { error: "La receta debe incluir al menos un paso de preparación." }),
  estimated_kcal: z
    .number({ error: "Las calorías estimadas deben ser un número." })
    .min(0, { error: "Las calorías estimadas no pueden ser negativas." })
    .max(10000, { error: "Las calorías estimadas superan el límite permitido." }),
  estimated_protein_g: z
    .number({ error: "La proteína estimada debe ser un número." })
    .min(0, { error: "La proteína estimada no puede ser negativa." })
    .max(500, { error: "La proteína estimada supera el límite permitido." }),
  last_cooked_at: isoDateTimeSchema.optional(),
});

export const createRecipeSchema = z.object({
  id: uuidV4Schema.default(() => createClientId()),
  name: trimmedNameSchema,
  description: recipeSchema.shape.description.default(""),
  servings: recipeSchema.shape.servings.default(1),
  prep_minutes: recipeSchema.shape.prep_minutes,
  difficulty: recipeDifficultySchema.default("quick"),
  meal_prep_friendly: z.boolean().default(false),
  status: recipeStatusSchema.default("active"),
  ingredients: recipeSchema.shape.ingredients,
  steps: recipeSchema.shape.steps,
  estimated_kcal: recipeSchema.shape.estimated_kcal,
  estimated_protein_g: recipeSchema.shape.estimated_protein_g,
  last_cooked_at: isoDateTimeSchema.optional(),
});

export const patchRecipeSchema = z
  .object({
    name: trimmedNameSchema.optional(),
    description: recipeSchema.shape.description.optional(),
    servings: recipeSchema.shape.servings.optional(),
    prep_minutes: recipeSchema.shape.prep_minutes.optional(),
    difficulty: recipeDifficultySchema.optional(),
    meal_prep_friendly: z.boolean().optional(),
    status: recipeStatusSchema.optional(),
    ingredients: recipeSchema.shape.ingredients.optional(),
    steps: recipeSchema.shape.steps.optional(),
    estimated_kcal: recipeSchema.shape.estimated_kcal.optional(),
    estimated_protein_g: recipeSchema.shape.estimated_protein_g.optional(),
    last_cooked_at: isoDateTimeSchema.nullable().optional(),
  })
  .refine(hasAtLeastOneDefinedField, {
    error: "Debes proporcionar al menos un campo para actualizar la receta.",
  });

// ---------------------------------------------------------------------------
// MealPlanEntry
// ---------------------------------------------------------------------------

export const mealPlanStatusSchema = z.enum(MEAL_PLAN_STATUSES, {
  error: "El estado de la comida planificada no es válido.",
});

export const mealPlanEntrySchema = z.object({
  id: uuidV4Schema,
  planned_date: isoDateSchema,
  meal_slot: mealTypeSchema,
  recipe_id: uuidV4Schema,
  servings: z
    .number({ error: "Las porciones planificadas deben ser un número." })
    .positive({ error: "Las porciones planificadas deben ser mayores que cero." })
    .max(50, { error: "Las porciones planificadas no pueden superar 50." }),
  status: mealPlanStatusSchema,
});

export const createMealPlanEntrySchema = z.object({
  id: uuidV4Schema.default(() => createClientId()),
  planned_date: isoDateSchema,
  meal_slot: mealTypeSchema,
  recipe_id: uuidV4Schema,
  servings: mealPlanEntrySchema.shape.servings.default(1),
  status: mealPlanStatusSchema.default("planned"),
});

export const patchMealPlanEntrySchema = z
  .object({
    planned_date: isoDateSchema.optional(),
    meal_slot: mealTypeSchema.optional(),
    recipe_id: uuidV4Schema.optional(),
    servings: mealPlanEntrySchema.shape.servings.optional(),
    status: mealPlanStatusSchema.optional(),
  })
  .refine(hasAtLeastOneDefinedField, {
    error: "Debes proporcionar al menos un campo para actualizar el plan de comidas.",
  });

export type PatchGoalConfigInput = z.infer<typeof patchGoalConfigSchema>;
export type PatchMealLogInput = z.infer<typeof patchMealLogSchema>;
export type PatchWaterLogInput = z.infer<typeof patchWaterLogSchema>;
export type PatchBowelLogInput = z.infer<typeof patchBowelLogSchema>;
export type PatchWeightLogInput = z.infer<typeof patchWeightLogSchema>;
export type PatchPantryItemInput = z.infer<typeof patchPantryItemSchema>;
export type PatchRecipeInput = z.infer<typeof patchRecipeSchema>;
export type PatchMealPlanEntryInput = z.infer<typeof patchMealPlanEntrySchema>;
