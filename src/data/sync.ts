import { z } from "zod";
import {
  bowelLogSchema,
  goalConfigSchema,
  mealLogSchema,
  mealPlanEntrySchema,
  pantryItemSchema,
  recipeSchema,
  waterLogSchema,
  weightLogSchema,
} from "../domain/schemas.ts";
import type {
  BowelLog,
  GoalConfig,
  MealLog,
  MealPlanEntry,
  PantryItem,
  Recipe,
  WaterLog,
  WeightLog,
} from "../domain/types.ts";
import type { NutriTrackDataState } from "../state/storeCore.ts";
import {
  OUTBOX_ENTITIES,
  type FlushOutboxResult,
  type OutboxEntity,
  type OutboxOperation,
  type OutboxSender,
} from "./outbox.ts";

/**
 * Capa de sincronización remota de NutriTrack contra el esquema `nutritrack` de Supabase.
 * Pura en lógica de mapeo, validación, sanitización y merge; sin dependencias de React Native.
 */

export const SYNC_SCHEMA = "nutritrack" as const;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const authCredentialsSchema = z.object({
  email: z
    .string({ error: "Ingresa tu correo electrónico." })
    .trim()
    .email({ error: "Ingresa un correo electrónico válido." })
    .max(254, { error: "El correo electrónico es demasiado largo." }),
  password: z
    .string({ error: "Ingresa tu contraseña." })
    .min(6, { error: "La contraseña debe tener al menos 6 caracteres." })
    .max(128, { error: "La contraseña no puede superar los 128 caracteres." }),
});

export type AuthCredentialsInput = z.infer<typeof authCredentialsSchema>;

export interface SupabaseLikeError {
  message?: string;
  code?: string;
  status?: number;
  details?: string | null;
  hint?: string | null;
}

export interface SupabaseQueryResult<T = unknown> {
  data?: T | null;
  error: SupabaseLikeError | null;
}

export interface SupabaseFilterBuilder<T = unknown>
  extends PromiseLike<SupabaseQueryResult<T>> {
  eq(column: string, value: string): SupabaseFilterBuilder<T>;
}

export interface SupabaseTableClient {
  upsert(
    values: Record<string, unknown>,
    options?: { onConflict?: string }
  ): PromiseLike<SupabaseQueryResult>;
  update(values: Record<string, unknown>): SupabaseFilterBuilder;
  delete(): SupabaseFilterBuilder;
  select(columns: string): SupabaseFilterBuilder<unknown[]>;
}

export interface SupabaseSchemaClient {
  from(table: OutboxEntity): SupabaseTableClient;
}

export interface SupabaseSyncClient {
  schema(schema: typeof SYNC_SCHEMA): SupabaseSchemaClient;
}

export interface UserSnapshot {
  goalConfig: GoalConfig | null;
  mealLogs: MealLog[];
  waterLogs: WaterLog[];
  bowelLogs: BowelLog[];
  weightLogs: WeightLog[];
  pantryItems: PantryItem[];
  recipes: Recipe[];
  mealPlanEntries: MealPlanEntry[];
}

/**
 * Columnas escribibles permitidas por entidad (excluye `id`, `user_id`, `created_at` y `updated_at`
 * para impedir inyección de campos internos o suplantación de `user_id`).
 */
const ENTITY_WRITABLE_FIELDS: Readonly<Record<OutboxEntity, readonly string[]>> = {
  goal_configs: [
    "mode",
    "daily_kcal_target",
    "daily_protein_g_target",
    "daily_water_ml_target",
    "target_weight_kg",
  ],
  recipes: [
    "name",
    "description",
    "servings",
    "prep_minutes",
    "difficulty",
    "meal_prep_friendly",
    "status",
    "ingredients",
    "steps",
    "estimated_kcal",
    "estimated_protein_g",
    "last_cooked_at",
  ],
  pantry_items: [
    "name",
    "quantity",
    "unit",
    "low_stock_threshold",
    "expires_at",
    "status",
  ],
  meal_logs: [
    "name",
    "meal_type",
    "kcal",
    "protein_g",
    "carbs_g",
    "fat_g",
    "recipe_id",
    "logged_at",
    "is_frequent",
  ],
  water_logs: ["amount_ml", "logged_at"],
  bowel_logs: ["scale", "note", "logged_at"],
  weight_logs: ["weight_kg", "note", "logged_at"],
  meal_plan_entries: [
    "planned_date",
    "meal_slot",
    "recipe_id",
    "servings",
    "status",
  ],
};

function assertValidUserId(userId: string): string {
  const trimmed = userId.trim();
  if (!UUID_REGEX.test(trimmed)) {
    throw new Error("La sesión de usuario no es válida para sincronizar.");
  }
  return trimmed;
}

function normalizeFieldValue(
  entity: OutboxEntity,
  field: string,
  value: unknown
): unknown {
  if (entity === "pantry_items" && field === "expires_at" && typeof value === "string") {
    const trimmed = value.trim();
    return trimmed.length >= 10 ? trimmed.slice(0, 10) : trimmed;
  }
  return value;
}

/**
 * Extrae únicamente las columnas permitidas presentes en el payload de la operación.
 * En `patch` nunca rellena defaults ni incluye `id` ni `user_id` provenientes del payload.
 */
function pickAllowedPayloadFields(
  entity: OutboxEntity,
  payload: Record<string, unknown> | undefined
): Record<string, unknown> {
  if (!payload) {
    return {};
  }

  const allowed = ENTITY_WRITABLE_FIELDS[entity];
  const result: Record<string, unknown> = {};

  for (const field of allowed) {
    if (!Object.prototype.hasOwnProperty.call(payload, field)) {
      continue;
    }
    const rawValue = payload[field];
    if (rawValue === undefined) {
      continue;
    }
    result[field] = normalizeFieldValue(entity, field, rawValue);
  }

  return result;
}

/**
 * Sanitiza cualquier error proveniente de Supabase, PostgREST, Auth o red
 * sin exponer detalles internos de BD, nombres de tablas, SQL ni stack traces.
 */
export function sanitizeSupabaseError(
  error: unknown,
  context: "auth" | "sync" = "sync"
): string {
  const errObj =
    typeof error === "object" && error !== null
      ? (error as SupabaseLikeError)
      : null;

  const rawMessage =
    typeof error === "string"
      ? error
      : error instanceof Error
        ? error.message
        : typeof errObj?.message === "string"
          ? errObj.message
          : "";

  const lower = rawMessage.toLowerCase();
  const code = typeof errObj?.code === "string" ? errObj.code.toUpperCase() : "";
  const status = typeof errObj?.status === "number" ? errObj.status : undefined;

  if (
    lower.includes("failed to fetch") ||
    lower.includes("network request failed") ||
    lower.includes("fetch failed") ||
    lower.includes("networkerror") ||
    lower.includes("econnrefused") ||
    lower.includes("err_network") ||
    lower.includes("timeout") ||
    lower.includes("aborterror")
  ) {
    return "Sin conexión con el servidor. Tus cambios siguen guardados localmente.";
  }

  if (context === "auth") {
    if (
      lower.includes("invalid login credentials") ||
      code === "INVALID_CREDENTIALS"
    ) {
      return "Correo o contraseña incorrectos.";
    }
    if (lower.includes("email not confirmed") || code === "EMAIL_NOT_CONFIRMED") {
      return "Confirma tu correo electrónico antes de iniciar sesión.";
    }
    if (
      lower.includes("user already registered") ||
      lower.includes("already been registered") ||
      code === "USER_ALREADY_EXISTS"
    ) {
      return "Ya existe una cuenta registrada con este correo.";
    }
    if (
      lower.includes("password") ||
      code === "WEAK_PASSWORD"
    ) {
      return "La contraseña no cumple los requisitos mínimos de seguridad.";
    }
    if (status === 429 || lower.includes("rate limit") || lower.includes("too many")) {
      return "Demasiados intentos. Espera un momento antes de volver a intentarlo.";
    }
    return "No se pudo completar la autenticación. Intenta de nuevo.";
  }

  // Contexto `sync`
  if (
    status === 401 ||
    code === "PGRST301" ||
    lower.includes("jwt") ||
    lower.includes("not authenticated")
  ) {
    return "Tu sesión expiró. Inicia sesión nuevamente para sincronizar.";
  }

  if (
    status === 403 ||
    code === "42501" ||
    lower.includes("permission denied") ||
    lower.includes("row-level security")
  ) {
    return "No tienes permisos para sincronizar este registro.";
  }

  if (code === "23503") {
    return "Un registro relacionado aún no está sincronizado. Vuelve a intentar.";
  }

  if (code === "23514" || code === "22P02" || code === "23502") {
    return "Algunos datos no cumplen el formato esperado por el servidor.";
  }

  if (status === 429) {
    return "Demasiadas solicitudes de sincronización. Intenta de nuevo en un momento.";
  }

  return "No se pudo sincronizar con la nube. Tus datos locales siguen seguros.";
}

/**
 * Crea un `OutboxSender` compatible con `flushOutbox(...)` que ejecuta `upsert`, `patch`
 * y `delete` sobre las 8 tablas del esquema `nutritrack`.
 */
export function createSupabaseOutboxSender(
  supabase: SupabaseSyncClient,
  userId: string
): OutboxSender {
  const safeUserId = assertValidUserId(userId);

  return async (operation: OutboxOperation): Promise<void> => {
    if (!OUTBOX_ENTITIES.includes(operation.entity)) {
      throw new Error("Entidad de sincronización no soportada.");
    }

    const table = supabase.schema(SYNC_SCHEMA).from(operation.entity);

    try {
      if (operation.type === "upsert") {
        const cleanFields = pickAllowedPayloadFields(
          operation.entity,
          operation.payload
        );
        if (Object.keys(cleanFields).length === 0) {
          throw new Error(
            "La operación de guardado no contiene campos válidos para sincronizar."
          );
        }

        const row: Record<string, unknown> = {
          ...cleanFields,
          id: operation.record_id,
          user_id: safeUserId,
        };

        const { error } = await table.upsert(row, { onConflict: "id" });
        if (error) {
          throw new Error(sanitizeSupabaseError(error, "sync"));
        }
        return;
      }

      if (operation.type === "patch") {
        const cleanPatch = pickAllowedPayloadFields(
          operation.entity,
          operation.payload
        );
        if (Object.keys(cleanPatch).length === 0) {
          throw new Error(
            "La operación de actualización no contiene campos válidos para sincronizar."
          );
        }

        const { error } = await table
          .update(cleanPatch)
          .eq("id", operation.record_id)
          .eq("user_id", safeUserId);

        if (error) {
          throw new Error(sanitizeSupabaseError(error, "sync"));
        }
        return;
      }

      if (operation.type === "delete") {
        const { error } = await table
          .delete()
          .eq("id", operation.record_id)
          .eq("user_id", safeUserId);

        if (error) {
          throw new Error(sanitizeSupabaseError(error, "sync"));
        }
      }
    } catch (error: unknown) {
      if (
        error instanceof Error &&
        (error.message.startsWith("La operación de ") ||
          error.message.startsWith("Sin conexión") ||
          error.message.startsWith("Tu sesión expiró") ||
          error.message.startsWith("No tienes permisos") ||
          error.message.startsWith("Un registro relacionado") ||
          error.message.startsWith("Algunos datos no cumplen") ||
          error.message.startsWith("Demasiadas solicitudes") ||
          error.message.startsWith("No se pudo sincronizar"))
      ) {
        throw error;
      }
      throw new Error(sanitizeSupabaseError(error, "sync"));
    }
  };
}

// ---------------------------------------------------------------------------
// Normalización de filas remotas → tipos puros del dominio
// ---------------------------------------------------------------------------

function toNumber(value: unknown): unknown {
  if (typeof value === "number") {
    return value;
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : value;
  }
  return value;
}

function toOptionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  const num = toNumber(value);
  return typeof num === "number" ? num : undefined;
}

function toOptionalString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function asRecord(row: unknown): Record<string, unknown> | null {
  return typeof row === "object" && row !== null
    ? (row as Record<string, unknown>)
    : null;
}

function parseRemoteGoalConfig(rows: readonly unknown[]): GoalConfig | null {
  const sorted = [...rows]
    .map(asRecord)
    .filter((row): row is Record<string, unknown> => row !== null)
    .sort((a, b) =>
      String(b.updated_at ?? "").localeCompare(String(a.updated_at ?? ""))
    );

  for (const row of sorted) {
    const candidate = {
      id: row.id,
      mode: row.mode,
      daily_kcal_target: toNumber(row.daily_kcal_target),
      daily_protein_g_target: toNumber(row.daily_protein_g_target),
      daily_water_ml_target: toNumber(row.daily_water_ml_target),
      target_weight_kg: toOptionalNumber(row.target_weight_kg),
    };
    const parsed = goalConfigSchema.safeParse(candidate);
    if (parsed.success) {
      return parsed.data;
    }
  }
  return null;
}

function parseRemoteMealLogs(rows: readonly unknown[]): MealLog[] {
  const items: MealLog[] = [];
  for (const raw of rows) {
    const row = asRecord(raw);
    if (!row) continue;
    const candidate = {
      id: row.id,
      name: row.name,
      meal_type: row.meal_type,
      kcal: toNumber(row.kcal),
      protein_g: toNumber(row.protein_g),
      carbs_g: toNumber(row.carbs_g),
      fat_g: toNumber(row.fat_g),
      recipe_id: toOptionalString(row.recipe_id),
      logged_at: row.logged_at,
      is_frequent: Boolean(row.is_frequent),
    };
    const parsed = mealLogSchema.safeParse(candidate);
    if (parsed.success) {
      items.push(parsed.data);
    }
  }
  return items.sort((a, b) => b.logged_at.localeCompare(a.logged_at));
}

function parseRemoteWaterLogs(rows: readonly unknown[]): WaterLog[] {
  const items: WaterLog[] = [];
  for (const raw of rows) {
    const row = asRecord(raw);
    if (!row) continue;
    const candidate = {
      id: row.id,
      amount_ml: toNumber(row.amount_ml),
      logged_at: row.logged_at,
    };
    const parsed = waterLogSchema.safeParse(candidate);
    if (parsed.success) {
      items.push(parsed.data);
    }
  }
  return items.sort((a, b) => b.logged_at.localeCompare(a.logged_at));
}

function parseRemoteBowelLogs(rows: readonly unknown[]): BowelLog[] {
  const items: BowelLog[] = [];
  for (const raw of rows) {
    const row = asRecord(raw);
    if (!row) continue;
    const candidate = {
      id: row.id,
      scale: toNumber(row.scale),
      note: toOptionalString(row.note),
      logged_at: row.logged_at,
    };
    const parsed = bowelLogSchema.safeParse(candidate);
    if (parsed.success) {
      items.push(parsed.data);
    }
  }
  return items.sort((a, b) => b.logged_at.localeCompare(a.logged_at));
}

function parseRemoteWeightLogs(rows: readonly unknown[]): WeightLog[] {
  const items: WeightLog[] = [];
  for (const raw of rows) {
    const row = asRecord(raw);
    if (!row) continue;
    const candidate = {
      id: row.id,
      weight_kg: toNumber(row.weight_kg),
      note: toOptionalString(row.note),
      logged_at: row.logged_at,
    };
    const parsed = weightLogSchema.safeParse(candidate);
    if (parsed.success) {
      items.push(parsed.data);
    }
  }
  return items.sort((a, b) => b.logged_at.localeCompare(a.logged_at));
}

function parseRemotePantryItems(rows: readonly unknown[]): PantryItem[] {
  const items: PantryItem[] = [];
  for (const raw of rows) {
    const row = asRecord(raw);
    if (!row) continue;
    const candidate = {
      id: row.id,
      name: row.name,
      quantity: toNumber(row.quantity),
      unit: row.unit,
      low_stock_threshold: toNumber(row.low_stock_threshold),
      expires_at: toOptionalString(row.expires_at),
      status: row.status,
    };
    const parsed = pantryItemSchema.safeParse(candidate);
    if (parsed.success) {
      items.push(parsed.data);
    }
  }
  return items;
}

function parseRemoteRecipes(rows: readonly unknown[]): Recipe[] {
  const items: Recipe[] = [];
  for (const raw of rows) {
    const row = asRecord(raw);
    if (!row) continue;
    const candidate = {
      id: row.id,
      name: row.name,
      description: typeof row.description === "string" ? row.description : "",
      servings: toNumber(row.servings),
      prep_minutes: toNumber(row.prep_minutes),
      difficulty: row.difficulty,
      meal_prep_friendly: Boolean(row.meal_prep_friendly),
      status: row.status,
      ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
      steps: Array.isArray(row.steps) ? row.steps : [],
      estimated_kcal: toNumber(row.estimated_kcal),
      estimated_protein_g: toNumber(row.estimated_protein_g),
      last_cooked_at: toOptionalString(row.last_cooked_at),
    };
    const parsed = recipeSchema.safeParse(candidate);
    if (parsed.success) {
      items.push(parsed.data);
    }
  }
  return items;
}

function parseRemoteMealPlanEntries(rows: readonly unknown[]): MealPlanEntry[] {
  const items: MealPlanEntry[] = [];
  for (const raw of rows) {
    const row = asRecord(raw);
    if (!row) continue;
    const candidate = {
      id: row.id,
      planned_date:
        typeof row.planned_date === "string"
          ? row.planned_date.slice(0, 10)
          : row.planned_date,
      meal_slot: row.meal_slot,
      recipe_id: row.recipe_id,
      servings: toNumber(row.servings),
      status: row.status,
    };
    const parsed = mealPlanEntrySchema.safeParse(candidate);
    if (parsed.success) {
      items.push(parsed.data);
    }
  }
  return items;
}

/**
 * Descarga una instantánea completa de las 8 tablas del usuario autenticado
 * desde el esquema `nutritrack`.
 */
export async function pullUserSnapshot(
  supabase: SupabaseSyncClient,
  userId: string
): Promise<UserSnapshot> {
  const safeUserId = assertValidUserId(userId);
  const schemaClient = supabase.schema(SYNC_SCHEMA);

  try {
    const [
      goalRes,
      mealsRes,
      waterRes,
      bowelRes,
      weightRes,
      pantryRes,
      recipesRes,
      planRes,
    ] = await Promise.all([
      schemaClient.from("goal_configs").select("*").eq("user_id", safeUserId),
      schemaClient.from("meal_logs").select("*").eq("user_id", safeUserId),
      schemaClient.from("water_logs").select("*").eq("user_id", safeUserId),
      schemaClient.from("bowel_logs").select("*").eq("user_id", safeUserId),
      schemaClient.from("weight_logs").select("*").eq("user_id", safeUserId),
      schemaClient.from("pantry_items").select("*").eq("user_id", safeUserId),
      schemaClient.from("recipes").select("*").eq("user_id", safeUserId),
      schemaClient.from("meal_plan_entries").select("*").eq("user_id", safeUserId),
    ]);

    const firstError = [
      goalRes.error,
      mealsRes.error,
      waterRes.error,
      bowelRes.error,
      weightRes.error,
      pantryRes.error,
      recipesRes.error,
      planRes.error,
    ].find((err) => err !== null);

    if (firstError) {
      throw new Error(sanitizeSupabaseError(firstError, "sync"));
    }

    return {
      goalConfig: parseRemoteGoalConfig(goalRes.data ?? []),
      mealLogs: parseRemoteMealLogs(mealsRes.data ?? []),
      waterLogs: parseRemoteWaterLogs(waterRes.data ?? []),
      bowelLogs: parseRemoteBowelLogs(bowelRes.data ?? []),
      weightLogs: parseRemoteWeightLogs(weightRes.data ?? []),
      pantryItems: parseRemotePantryItems(pantryRes.data ?? []),
      recipes: parseRemoteRecipes(recipesRes.data ?? []),
      mealPlanEntries: parseRemoteMealPlanEntries(planRes.data ?? []),
    };
  } catch (error: unknown) {
    if (
      error instanceof Error &&
      (error.message.startsWith("Sin conexión") ||
        error.message.startsWith("Tu sesión expiró") ||
        error.message.startsWith("No tienes permisos") ||
        error.message.startsWith("No se pudo sincronizar"))
    ) {
      throw error;
    }
    throw new Error(sanitizeSupabaseError(error, "sync"));
  }
}

// ---------------------------------------------------------------------------
// Merge seguro preservando operaciones pendientes en `outboxQueue`
// ---------------------------------------------------------------------------

function mergeCollectionByEntity<T extends { id: string }>(
  entity: OutboxEntity,
  localItems: readonly T[],
  remoteItems: readonly T[],
  outboxQueue: readonly OutboxOperation[],
  sortBy?: (a: T, b: T) => number
): T[] {
  const pendingDeleteIds = new Set<string>();
  const pendingMutatedIds = new Set<string>();

  for (const op of outboxQueue) {
    if (op.entity !== entity) {
      continue;
    }
    if (op.type === "delete") {
      pendingDeleteIds.add(op.record_id);
    } else {
      pendingMutatedIds.add(op.record_id);
    }
  }

  const merged = new Map<string, T>();

  for (const remote of remoteItems) {
    if (!pendingDeleteIds.has(remote.id)) {
      merged.set(remote.id, remote);
    }
  }

  for (const local of localItems) {
    if (pendingMutatedIds.has(local.id)) {
      merged.set(local.id, local);
    }
  }

  const result = Array.from(merged.values());
  if (sortBy) {
    result.sort(sortBy);
  }
  return result;
}

/**
 * Fusiona la instantánea remota del usuario con el estado local sin borrar
 * ni sobrescribir registros con operaciones pendientes en `outboxQueue`.
 */
export function mergeRemoteSnapshotWithLocal(
  localState: NutriTrackDataState,
  remoteSnapshot: UserSnapshot
): NutriTrackDataState {
  const { outboxQueue } = localState;
  const hasPendingGoalConfig = outboxQueue.some(
    (op) => op.entity === "goal_configs"
  );

  const nextGoalConfig = hasPendingGoalConfig
    ? localState.goalConfig
    : (remoteSnapshot.goalConfig ?? localState.goalConfig);

  return {
    goalConfig: nextGoalConfig,
    mealLogs: mergeCollectionByEntity(
      "meal_logs",
      localState.mealLogs,
      remoteSnapshot.mealLogs,
      outboxQueue,
      (a, b) => b.logged_at.localeCompare(a.logged_at)
    ),
    waterLogs: mergeCollectionByEntity(
      "water_logs",
      localState.waterLogs,
      remoteSnapshot.waterLogs,
      outboxQueue,
      (a, b) => b.logged_at.localeCompare(a.logged_at)
    ),
    bowelLogs: mergeCollectionByEntity(
      "bowel_logs",
      localState.bowelLogs,
      remoteSnapshot.bowelLogs,
      outboxQueue,
      (a, b) => b.logged_at.localeCompare(a.logged_at)
    ),
    weightLogs: mergeCollectionByEntity(
      "weight_logs",
      localState.weightLogs,
      remoteSnapshot.weightLogs,
      outboxQueue,
      (a, b) => b.logged_at.localeCompare(a.logged_at)
    ),
    pantryItems: mergeCollectionByEntity(
      "pantry_items",
      localState.pantryItems,
      remoteSnapshot.pantryItems,
      outboxQueue
    ),
    recipes: mergeCollectionByEntity(
      "recipes",
      localState.recipes,
      remoteSnapshot.recipes,
      outboxQueue
    ),
    mealPlanEntries: mergeCollectionByEntity(
      "meal_plan_entries",
      localState.mealPlanEntries,
      remoteSnapshot.mealPlanEntries,
      outboxQueue
    ),
    checkedShoppingKeys: localState.checkedShoppingKeys,
    outboxQueue,
  };
}

/**
 * Reconcilia el resultado de `flushOutbox` sobre la cola actual en memoria,
 * preservando operaciones nuevas o modificadas mientras el envío estaba en curso.
 */
export function reconcileOutboxAfterFlush(
  currentQueue: readonly OutboxOperation[],
  snapshotBeforeFlush: readonly OutboxOperation[],
  flushResult: FlushOutboxResult
): OutboxOperation[] {
  const syncedIdSet = new Set(flushResult.syncedIds);
  const snapshotById = new Map(
    snapshotBeforeFlush.map((op) => [op.id, op] as const)
  );
  const updatedById = new Map(
    flushResult.queue.map((op) => [op.id, op] as const)
  );

  const nextQueue: OutboxOperation[] = [];

  for (const currentOp of currentQueue) {
    const before = snapshotById.get(currentOp.id);

    // Operación nueva encolada durante el flush -> conservar intacta.
    if (!before) {
      nextQueue.push(currentOp);
      continue;
    }

    // Operación modificada/compactada mientras el flush corría -> conservar la versión más reciente.
    if (currentOp.updated_at !== before.updated_at || currentOp.type !== before.type) {
      nextQueue.push(currentOp);
      continue;
    }

    // Operación sincronizada sin cambios posteriores -> retirar de la cola.
    if (syncedIdSet.has(currentOp.id)) {
      continue;
    }

    // Operación fallida u omitida -> aplicar el contador/error actualizado.
    nextQueue.push(updatedById.get(currentOp.id) ?? currentOp);
  }

  return nextQueue;
}
