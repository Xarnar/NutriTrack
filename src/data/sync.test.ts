import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createClientId } from "../domain/schemas.ts";
import {
  applyAddMealLog,
  applyAddPantryItem,
  applyDeleteWaterLog,
  applyUpdatePantryItem,
  createEmptyState,
} from "../state/storeCore.ts";
import {
  enqueueOutboxOperation,
  flushOutbox,
  OUTBOX_ENTITIES,
  type OutboxEntity,
  type OutboxOperation,
} from "./outbox.ts";
import {
  authCredentialsSchema,
  createSupabaseOutboxSender,
  mergeRemoteSnapshotWithLocal,
  pullUserSnapshot,
  reconcileOutboxAfterFlush,
  sanitizeSupabaseError,
  type SupabaseFilterBuilder,
  type SupabaseLikeError,
  type SupabaseQueryResult,
  type SupabaseSyncClient,
} from "./sync.ts";

interface RecordedCall {
  schema: string;
  table: OutboxEntity;
  action: "upsert" | "update" | "delete" | "select";
  values?: Record<string, unknown>;
  options?: { onConflict?: string };
  filters: { column: string; value: string }[];
}

interface MockSupabaseConfig {
  selectData?: Partial<Record<OutboxEntity, unknown[]>>;
  errorFor?: (call: RecordedCall) => SupabaseLikeError | null;
}

function createMockSupabase(config: MockSupabaseConfig = {}) {
  const calls: RecordedCall[] = [];

  const client: SupabaseSyncClient = {
    schema(schemaName) {
      return {
        from(table) {
          const makeFilterBuilder = <T>(
            call: RecordedCall,
            resolveData: () => T | null
          ): SupabaseFilterBuilder<T> => {
            const builder: SupabaseFilterBuilder<T> = {
              eq(column, value) {
                call.filters.push({ column, value });
                return builder;
              },
              then(onfulfilled, onrejected) {
                calls.push(call);
                const error = config.errorFor ? config.errorFor(call) : null;
                const result: SupabaseQueryResult<T> = {
                  data: error ? null : resolveData(),
                  error,
                };
                return Promise.resolve(result).then(onfulfilled, onrejected);
              },
            };
            return builder;
          };

          return {
            upsert(values, options) {
              const call: RecordedCall = {
                schema: schemaName,
                table,
                action: "upsert",
                values,
                options,
                filters: [],
              };
              calls.push(call);
              const error = config.errorFor ? config.errorFor(call) : null;
              return Promise.resolve({ data: null, error });
            },
            update(values) {
              const call: RecordedCall = {
                schema: schemaName,
                table,
                action: "update",
                values,
                filters: [],
              };
              return makeFilterBuilder(call, () => null);
            },
            delete() {
              const call: RecordedCall = {
                schema: schemaName,
                table,
                action: "delete",
                filters: [],
              };
              return makeFilterBuilder(call, () => null);
            },
            select() {
              const call: RecordedCall = {
                schema: schemaName,
                table,
                action: "select",
                filters: [],
              };
              return makeFilterBuilder<unknown[]>(
                call,
                () => config.selectData?.[table] ?? []
              );
            },
          };
        },
      };
    },
  };

  return { client, calls };
}

const AUTH_USER_ID = createClientId();
const ATTACKER_USER_ID = createClientId();

describe("sync — createSupabaseOutboxSender (upsert, patch, delete y seguridad)", () => {
  it("ejecuta upsert en .schema('nutritrack').from(table) adjuntando user_id autenticado e ignorando campos no confiables", async () => {
    const { client, calls } = createMockSupabase();
    const sender = createSupabaseOutboxSender(client, AUTH_USER_ID);
    const mealId = createClientId();

    const op: OutboxOperation = {
      id: createClientId(),
      entity: "meal_logs",
      record_id: mealId,
      type: "upsert",
      payload: {
        id: createClientId(), // debe ser sobrescrito por record_id
        user_id: ATTACKER_USER_ID, // debe ser ignorado y reemplazado por AUTH_USER_ID
        role: "service_role", // campo inyectado no permitido -> debe filtrarse
        name: "Arroz con huevo y aguacate",
        meal_type: "lunch",
        kcal: 640,
        protein_g: 28,
        carbs_g: 62,
        fat_g: 26,
        logged_at: "2026-12-28T13:15:00-05:00",
        is_frequent: true,
      },
      created_at: "2026-12-28T13:15:00-05:00",
      updated_at: "2026-12-28T13:15:00-05:00",
      retry_count: 0,
      synced_remotely: false,
    };

    await sender(op);

    assert.equal(calls.length, 1);
    const recorded = calls[0];
    assert.ok(recorded);
    assert.equal(recorded.schema, "nutritrack");
    assert.equal(recorded.table, "meal_logs");
    assert.equal(recorded.action, "upsert");
    assert.deepEqual(recorded.options, { onConflict: "id" });
    assert.equal(recorded.values?.id, mealId);
    assert.equal(recorded.values?.user_id, AUTH_USER_ID);
    assert.equal(recorded.values?.name, "Arroz con huevo y aguacate");
    assert.equal("role" in (recorded.values ?? {}), false);
  });

  it("ejecuta patch enviando únicamente los campos presentes sin defaults ocultos", async () => {
    const { client, calls } = createMockSupabase();
    const sender = createSupabaseOutboxSender(client, AUTH_USER_ID);
    const pantryId = createClientId();

    const op: OutboxOperation = {
      id: createClientId(),
      entity: "pantry_items",
      record_id: pantryId,
      type: "patch",
      payload: {
        quantity: 2,
        user_id: ATTACKER_USER_ID, // debe ser ignorado en patch
        id: createClientId(), // debe ser ignorado en patch
      },
      created_at: "2026-12-28T14:00:00-05:00",
      updated_at: "2026-12-28T14:00:00-05:00",
      retry_count: 0,
      synced_remotely: true,
    };

    await sender(op);

    assert.equal(calls.length, 1);
    const recorded = calls[0];
    assert.ok(recorded);
    assert.equal(recorded.schema, "nutritrack");
    assert.equal(recorded.table, "pantry_items");
    assert.equal(recorded.action, "update");
    // Solo `quantity` presente; ningún campo omitido ni defaults como `status` o `low_stock_threshold`
    assert.deepEqual(recorded.values, { quantity: 2 });
    assert.deepEqual(recorded.filters, [
      { column: "id", value: pantryId },
      { column: "user_id", value: AUTH_USER_ID },
    ]);
  });

  it("ejecuta delete filtrando por id y user_id del usuario autenticado", async () => {
    const { client, calls } = createMockSupabase();
    const sender = createSupabaseOutboxSender(client, AUTH_USER_ID);
    const waterId = createClientId();

    const op: OutboxOperation = {
      id: createClientId(),
      entity: "water_logs",
      record_id: waterId,
      type: "delete",
      created_at: "2026-12-28T14:10:00-05:00",
      updated_at: "2026-12-28T14:10:00-05:00",
      retry_count: 0,
      synced_remotely: true,
    };

    await sender(op);

    assert.equal(calls.length, 1);
    const recorded = calls[0];
    assert.ok(recorded);
    assert.equal(recorded.schema, "nutritrack");
    assert.equal(recorded.table, "water_logs");
    assert.equal(recorded.action, "delete");
    assert.deepEqual(recorded.filters, [
      { column: "id", value: waterId },
      { column: "user_id", value: AUTH_USER_ID },
    ]);
  });

  it("soporta las 8 entidades del esquema nutritrack a través de flushOutbox", async () => {
    const { client, calls } = createMockSupabase();
    const sender = createSupabaseOutboxSender(client, AUTH_USER_ID);

    let queue: OutboxOperation[] = [];
    const samplePayloads: Record<OutboxEntity, Record<string, unknown>> = {
      goal_configs: {
        mode: "gain",
        daily_kcal_target: 2700,
        daily_protein_g_target: 140,
        daily_water_ml_target: 2500,
      },
      recipes: {
        name: "Pasta con atún",
        prep_minutes: 20,
        difficulty: "quick",
        meal_prep_friendly: true,
        status: "active",
        ingredients: [{ name: "Pasta", quantity: 100, unit: "g" }],
        steps: ["Hervir la pasta"],
        estimated_kcal: 540,
        estimated_protein_g: 32,
      },
      pantry_items: {
        name: "Avena",
        quantity: 500,
        unit: "g",
        low_stock_threshold: 100,
        expires_at: "2027-01-15T00:00:00Z",
        status: "available",
      },
      meal_logs: {
        name: "Desayuno proteico",
        meal_type: "breakfast",
        kcal: 550,
        protein_g: 34,
        logged_at: "2026-12-28T08:00:00-05:00",
      },
      water_logs: { amount_ml: 250, logged_at: "2026-12-28T08:05:00-05:00" },
      bowel_logs: { scale: 4, logged_at: "2026-12-28T08:15:00-05:00" },
      weight_logs: { weight_kg: 71.2, logged_at: "2026-12-28T08:20:00-05:00" },
      meal_plan_entries: {
        planned_date: "2026-12-29",
        meal_slot: "lunch",
        recipe_id: createClientId(),
        servings: 1,
        status: "planned",
      },
    };

    for (const entity of OUTBOX_ENTITIES) {
      queue = enqueueOutboxOperation(queue, {
        entity,
        record_id: createClientId(),
        type: "upsert",
        payload: samplePayloads[entity],
        created_at: "2026-12-28T09:00:00-05:00",
      });
    }

    const result = await flushOutbox(queue, sender);
    assert.equal(result.failed.length, 0);
    assert.equal(result.syncedIds.length, 8);
    assert.equal(result.queue.length, 0);
    assert.deepEqual(
      calls.map((call) => call.table),
      [...OUTBOX_ENTITIES]
    );
    // Verifica normalización de `expires_at` a formato `date` (YYYY-MM-DD)
    const pantryCall = calls.find((call) => call.table === "pantry_items");
    assert.equal(pantryCall?.values?.expires_at, "2027-01-15");
  });

  it("sanitiza errores de Supabase sin filtrar detalles internos ni stack traces", async () => {
    const { client } = createMockSupabase({
      errorFor: () => ({
        code: "42501",
        message:
          'new row violates row-level security policy for table "nutritrack.meal_logs"\nDETAIL: Failing row contains (...)\n    at PostgrestBuilder.then (/internal/node_modules/...)',
      }),
    });
    const sender = createSupabaseOutboxSender(client, AUTH_USER_ID);

    const queue = enqueueOutboxOperation([], {
      entity: "meal_logs",
      record_id: createClientId(),
      type: "upsert",
      payload: {
        name: "Almuerzo",
        meal_type: "lunch",
        kcal: 600,
        protein_g: 30,
        logged_at: "2026-12-28T13:00:00-05:00",
      },
    });

    const result = await flushOutbox(queue, sender, { stopOnError: true });
    assert.equal(result.failed.length, 1);
    const errorMsg = result.failed[0]?.error ?? "";
    assert.equal(errorMsg, "No tienes permisos para sincronizar este registro.");
    assert.equal(errorMsg.includes("nutritrack.meal_logs"), false);
    assert.equal(errorMsg.includes("node_modules"), false);

    assert.equal(
      sanitizeSupabaseError(new TypeError("Failed to fetch"), "sync"),
      "Sin conexión con el servidor. Tus cambios siguen guardados localmente."
    );
    assert.equal(
      sanitizeSupabaseError({ message: "Invalid login credentials" }, "auth"),
      "Correo o contraseña incorrectos."
    );
    assert.equal(
      sanitizeSupabaseError({ code: "PGRST301", message: "JWT expired" }, "sync"),
      "Tu sesión expiró. Inicia sesión nuevamente para sincronizar."
    );
  });
});

describe("sync — pullUserSnapshot y merge preservando pendientes del outbox", () => {
  it("descarga las 8 tablas del usuario y preserva cambios/borrados locales pendientes en outboxQueue", async () => {
    const remoteGoalId = createClientId();
    const remoteWaterKeepId = createClientId();
    const remoteWaterDeleteId = createClientId();
    const remotePantryId = createClientId();

    const { client, calls } = createMockSupabase({
      selectData: {
        goal_configs: [
          {
            id: remoteGoalId,
            user_id: AUTH_USER_ID,
            mode: "maintain",
            daily_kcal_target: "2300",
            daily_protein_g_target: "120",
            daily_water_ml_target: 2400,
            target_weight_kg: null,
            updated_at: "2026-12-28T10:00:00Z",
          },
        ],
        water_logs: [
          {
            id: remoteWaterKeepId,
            user_id: AUTH_USER_ID,
            amount_ml: 500,
            logged_at: "2026-12-28T09:00:00-05:00",
          },
          {
            id: remoteWaterDeleteId,
            user_id: AUTH_USER_ID,
            amount_ml: 250,
            logged_at: "2026-12-28T08:00:00-05:00",
          },
        ],
        pantry_items: [
          {
            id: remotePantryId,
            user_id: AUTH_USER_ID,
            name: "Huevos",
            quantity: "12",
            unit: "u",
            low_stock_threshold: "4",
            expires_at: null,
            status: "available",
          },
        ],
      },
    });

    const snapshot = await pullUserSnapshot(client, AUTH_USER_ID);

    // Consultó las 8 tablas en el esquema `nutritrack` filtrando por `user_id`
    assert.equal(calls.length, 8);
    assert.ok(calls.every((call) => call.schema === "nutritrack"));
    assert.ok(
      calls.every((call) =>
        call.filters.some(
          (f) => f.column === "user_id" && f.value === AUTH_USER_ID
        )
      )
    );
    assert.equal(snapshot.goalConfig?.daily_kcal_target, 2300);
    assert.equal(snapshot.pantryItems[0]?.quantity, 12);

    // Construimos estado local con:
    // 1. Una comida local nueva pendiente de upsert
    // 2. Un producto de despensa remoto editado localmente (patch pendiente: quantity = 6)
    // 3. Un registro de agua remoto borrado localmente (delete pendiente)
    let localState = createEmptyState();
    localState = {
      ...localState,
      waterLogs: [
        {
          id: remoteWaterDeleteId,
          amount_ml: 250,
          logged_at: "2026-12-28T08:00:00-05:00",
        },
      ],
      pantryItems: [
        {
          id: remotePantryId,
          name: "Huevos",
          quantity: 12,
          unit: "u",
          low_stock_threshold: 4,
          status: "available",
        },
      ],
      checkedShoppingKeys: ["huevos::u"],
    };

    const addedMeal = applyAddMealLog(localState, {
      name: "Batido de banano y avena",
      meal_type: "snack",
      kcal: 420,
      protein_g: 24,
      logged_at: "2026-12-28T16:00:00-05:00",
    });
    assert.equal(addedMeal.result.ok, true);
    localState = addedMeal.nextState;

    const patchedPantry = applyUpdatePantryItem(localState, remotePantryId, {
      quantity: 6,
    });
    assert.equal(patchedPantry.result.ok, true);
    localState = patchedPantry.nextState;

    const deletedWater = applyDeleteWaterLog(localState, remoteWaterDeleteId);
    assert.equal(deletedWater.result.ok, true);
    localState = deletedWater.nextState;

    const pendingCountBeforeMerge = localState.outboxQueue.length;
    assert.equal(pendingCountBeforeMerge, 3);

    const merged = mergeRemoteSnapshotWithLocal(localState, snapshot);

    // 1. `outboxQueue` y `checkedShoppingKeys` permanecen intactos
    assert.equal(merged.outboxQueue.length, pendingCountBeforeMerge);
    assert.deepEqual(merged.checkedShoppingKeys, ["huevos::u"]);

    // 2. La meta remota se adopta porque no había patch/upsert local pendiente en goal_configs
    assert.equal(merged.goalConfig.id, remoteGoalId);
    assert.equal(merged.goalConfig.mode, "maintain");

    // 3. La comida local pendiente de envío NO se pierde
    assert.equal(merged.mealLogs.length, 1);
    assert.equal(merged.mealLogs[0]?.name, "Batido de banano y avena");

    // 4. El producto de despensa conserva la edición local pendiente (quantity = 6, no 12)
    const mergedEggs = merged.pantryItems.find((item) => item.id === remotePantryId);
    assert.equal(mergedEggs?.quantity, 6);

    // 5. El agua remota que sigue viva aparece, y la borrada localmente NO resucita
    assert.equal(merged.waterLogs.length, 1);
    assert.equal(merged.waterLogs[0]?.id, remoteWaterKeepId);
  });

  it("reconcileOutboxAfterFlush conserva operaciones nuevas creadas mientras el envío estaba en curso", () => {
    const initialState = createEmptyState();
    const first = applyAddPantryItem(initialState, {
      name: "Arroz",
      quantity: 1,
      unit: "kg",
    });
    const snapshotBeforeFlush = first.nextState.outboxQueue;

    // Mientras el flush corría, el usuario agregó otro producto localmente
    const second = applyAddPantryItem(first.nextState, {
      name: "Lentejas",
      quantity: 500,
      unit: "g",
    });

    const firstOpId = snapshotBeforeFlush[0]?.id ?? "";
    const reconciled = reconcileOutboxAfterFlush(
      second.nextState.outboxQueue,
      snapshotBeforeFlush,
      {
        queue: [],
        syncedIds: [firstOpId],
        failed: [],
        skippedIds: [],
      }
    );

    assert.equal(reconciled.length, 1);
    assert.equal(reconciled[0]?.payload?.name, "Lentejas");
  });

  it("valida credenciales de autenticación con Zod y mensajes en español", () => {
    assert.equal(
      authCredentialsSchema.safeParse({
        email: "usuario@ejemplo.com",
        password: "clave-segura-123",
      }).success,
      true
    );

    const invalidEmail = authCredentialsSchema.safeParse({
      email: "no-es-correo",
      password: "clave-segura-123",
    });
    assert.equal(invalidEmail.success, false);

    const shortPass = authCredentialsSchema.safeParse({
      email: "usuario@ejemplo.com",
      password: "123",
    });
    assert.equal(shortPass.success, false);
  });
});
