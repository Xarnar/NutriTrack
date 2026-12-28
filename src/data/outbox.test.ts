import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createClientId } from "../domain/schemas.ts";
import {
  enqueueOutboxOperation,
  flushOutbox,
  markOperationFailed,
  markOperationSynced,
  outboxQueueSchema,
  type OutboxOperation,
} from "./outbox.ts";

describe("outbox — encolado y compactación idempotente", () => {
  it("encola operaciones en orden FIFO sin mutar la cola original", () => {
    const initial: OutboxOperation[] = [];
    const waterId = createClientId();
    const mealId = createClientId();

    const q1 = enqueueOutboxOperation(initial, {
      entity: "water_logs",
      record_id: waterId,
      type: "upsert",
      payload: { id: waterId, amount_ml: 500, logged_at: "2026-12-28T10:00:00Z" },
      created_at: "2026-12-28T10:00:00Z",
    });

    const q2 = enqueueOutboxOperation(q1, {
      entity: "meal_logs",
      record_id: mealId,
      type: "upsert",
      payload: { id: mealId, name: "Avena con fruta", kcal: 480 },
      created_at: "2026-12-28T10:05:00Z",
    });

    assert.equal(initial.length, 0);
    assert.equal(q1.length, 1);
    assert.equal(q2.length, 2);
    assert.equal(q2[0]?.entity, "water_logs");
    assert.equal(q2[1]?.entity, "meal_logs");
    assert.equal(q2[0]?.retry_count, 0);
    assert.equal(q2[0]?.synced_remotely, false);
    assert.equal(outboxQueueSchema.safeParse(q2).success, true);
  });

  it("compacta upsert + patch fusionando el payload y preservando posición FIFO", () => {
    const recipeId = createClientId();
    const waterId = createClientId();

    let queue = enqueueOutboxOperation([], {
      entity: "recipes",
      record_id: recipeId,
      type: "upsert",
      payload: { id: recipeId, name: "Arroz con pollo", prep_minutes: 30 },
      created_at: "2026-12-28T11:00:00Z",
    });

    queue = enqueueOutboxOperation(queue, {
      entity: "water_logs",
      record_id: waterId,
      type: "upsert",
      payload: { id: waterId, amount_ml: 250 },
      created_at: "2026-12-28T11:01:00Z",
    });

    queue = enqueueOutboxOperation(queue, {
      entity: "recipes",
      record_id: recipeId,
      type: "patch",
      payload: { prep_minutes: 25, meal_prep_friendly: true },
      created_at: "2026-12-28T11:05:00Z",
    });

    assert.equal(queue.length, 2);
    assert.equal(queue[0]?.entity, "recipes");
    assert.equal(queue[0]?.type, "upsert");
    assert.deepEqual(queue[0]?.payload, {
      id: recipeId,
      name: "Arroz con pollo",
      prep_minutes: 25,
      meal_prep_friendly: true,
    });
    assert.equal(queue[0]?.created_at, "2026-12-28T11:00:00Z");
    assert.equal(queue[0]?.updated_at, "2026-12-28T11:05:00Z");
    assert.equal(queue[1]?.entity, "water_logs");
  });

  it("compacta patch + patch fusionando campos sucesivos", () => {
    const itemId = createClientId();

    let queue = enqueueOutboxOperation([], {
      entity: "pantry_items",
      record_id: itemId,
      type: "patch",
      payload: { quantity: 2 },
      created_at: "2026-12-28T12:00:00Z",
    });

    queue = enqueueOutboxOperation(queue, {
      entity: "pantry_items",
      record_id: itemId,
      type: "patch",
      payload: { quantity: 1, status: "low" },
      created_at: "2026-12-28T12:03:00Z",
    });

    assert.equal(queue.length, 1);
    assert.equal(queue[0]?.type, "patch");
    assert.deepEqual(queue[0]?.payload, { quantity: 1, status: "low" });
    assert.equal(queue[0]?.synced_remotely, true);
  });

  it("cancela por completo upsert + delete si el registro nunca se sincronizó", () => {
    const weightId = createClientId();

    let queue = enqueueOutboxOperation([], {
      entity: "weight_logs",
      record_id: weightId,
      type: "upsert",
      payload: { id: weightId, weight_kg: 68.4 },
      created_at: "2026-12-28T08:00:00Z",
    });

    queue = enqueueOutboxOperation(queue, {
      entity: "weight_logs",
      record_id: weightId,
      type: "delete",
      created_at: "2026-12-28T08:02:00Z",
    });

    assert.equal(queue.length, 0);
  });

  it("convierte upsert previamente sincronizado + delete en una operación delete", () => {
    const bowelId = createClientId();

    let queue = enqueueOutboxOperation([], {
      entity: "bowel_logs",
      record_id: bowelId,
      type: "upsert",
      payload: { id: bowelId, scale: 4 },
      synced_remotely: true,
      created_at: "2026-12-28T09:00:00Z",
    });

    queue = enqueueOutboxOperation(queue, {
      entity: "bowel_logs",
      record_id: bowelId,
      type: "delete",
      created_at: "2026-12-28T09:05:00Z",
    });

    assert.equal(queue.length, 1);
    assert.equal(queue[0]?.type, "delete");
    assert.equal(queue[0]?.payload, undefined);
  });

  it("convierte patch + delete en delete y rechaza payloads vacíos en upsert/patch", () => {
    const planId = createClientId();

    let queue = enqueueOutboxOperation([], {
      entity: "meal_plan_entries",
      record_id: planId,
      type: "patch",
      payload: { status: "cooked" },
      created_at: "2026-12-28T13:00:00Z",
    });

    queue = enqueueOutboxOperation(queue, {
      entity: "meal_plan_entries",
      record_id: planId,
      type: "delete",
      created_at: "2026-12-28T13:05:00Z",
    });

    assert.equal(queue.length, 1);
    assert.equal(queue[0]?.type, "delete");

    assert.throws(
      () =>
        enqueueOutboxOperation([], {
          entity: "goal_configs",
          record_id: createClientId(),
          type: "patch",
          payload: {},
        }),
      /Operación outbox inválida/
    );
  });
});

describe("outbox — estado de operaciones y flushOutbox", () => {
  it("marca operaciones sincronizadas y fallidas preservando orden FIFO y sanitizando errores", () => {
    const id1 = createClientId();
    const id2 = createClientId();

    let queue = enqueueOutboxOperation([], {
      entity: "water_logs",
      record_id: id1,
      type: "upsert",
      payload: { id: id1, amount_ml: 300 },
      created_at: "2026-12-28T14:00:00Z",
    });
    queue = enqueueOutboxOperation(queue, {
      entity: "water_logs",
      record_id: id2,
      type: "upsert",
      payload: { id: id2, amount_ml: 250 },
      created_at: "2026-12-28T14:01:00Z",
    });

    const firstOpId = queue[0]?.id ?? "";
    const secondOpId = queue[1]?.id ?? "";

    const afterFail = markOperationFailed(
      queue,
      firstOpId,
      "Error de red temporal\n    at internalStack (/app/net.ts:10)",
      "2026-12-28T14:02:00Z"
    );

    assert.equal(afterFail[0]?.id, firstOpId);
    assert.equal(afterFail[1]?.id, secondOpId);
    assert.equal(afterFail[0]?.retry_count, 1);
    assert.equal(afterFail[0]?.last_error, "Error de red temporal");

    const afterSync = markOperationSynced(afterFail, firstOpId);
    assert.equal(afterSync.length, 1);
    assert.equal(afterSync[0]?.id, secondOpId);
  });

  it("ejecuta flushOutbox completo en orden FIFO", async () => {
    const id1 = createClientId();
    const id2 = createClientId();

    let queue = enqueueOutboxOperation([], {
      entity: "water_logs",
      record_id: id1,
      type: "upsert",
      payload: { id: id1, amount_ml: 250 },
      created_at: "2026-12-28T15:00:00Z",
    });
    queue = enqueueOutboxOperation(queue, {
      entity: "weight_logs",
      record_id: id2,
      type: "upsert",
      payload: { id: id2, weight_kg: 70.1 },
      created_at: "2026-12-28T15:01:00Z",
    });

    const sentOrder: string[] = [];
    const result = await flushOutbox(queue, async (op) => {
      sentOrder.push(op.record_id);
    });

    assert.deepEqual(sentOrder, [id1, id2]);
    assert.equal(result.queue.length, 0);
    assert.equal(result.syncedIds.length, 2);
    assert.equal(result.failed.length, 0);
    assert.equal(result.skippedIds.length, 0);
  });

  it("maneja flush parcial y reintento posterior tras fallo de red", async () => {
    const id1 = createClientId();
    const id2 = createClientId();
    const id3 = createClientId();

    let queue = enqueueOutboxOperation([], {
      entity: "water_logs",
      record_id: id1,
      type: "upsert",
      payload: { id: id1, amount_ml: 250 },
      created_at: "2026-12-28T16:00:00Z",
    });
    queue = enqueueOutboxOperation(queue, {
      entity: "meal_logs",
      record_id: id2,
      type: "upsert",
      payload: { id: id2, name: "Pollo con arroz", kcal: 650 },
      created_at: "2026-12-28T16:01:00Z",
    });
    queue = enqueueOutboxOperation(queue, {
      entity: "pantry_items",
      record_id: id3,
      type: "delete",
      created_at: "2026-12-28T16:02:00Z",
    });

    let failMealOnce = true;

    const firstPass = await flushOutbox(
      queue,
      async (op) => {
        if (op.record_id === id2 && failMealOnce) {
          failMealOnce = false;
          throw new Error("Sin conexión al servidor");
        }
      },
      { now: () => "2026-12-28T16:05:00Z" }
    );

    assert.equal(firstPass.syncedIds.length, 2);
    assert.equal(firstPass.failed.length, 1);
    assert.equal(firstPass.queue.length, 1);
    assert.equal(firstPass.queue[0]?.record_id, id2);
    assert.equal(firstPass.queue[0]?.retry_count, 1);
    assert.equal(firstPass.queue[0]?.last_error, "Sin conexión al servidor");

    // Al recuperar conectividad, el reintento vacía la cola.
    const secondPass = await flushOutbox(firstPass.queue, async () => undefined);
    assert.equal(secondPass.queue.length, 0);
    assert.equal(secondPass.syncedIds.length, 1);
    assert.equal(secondPass.failed.length, 0);
  });

  it("respeta stopOnError en modo offline y maxRetries en operaciones agotadas", async () => {
    const id1 = createClientId();
    const id2 = createClientId();

    let queue = enqueueOutboxOperation([], {
      entity: "water_logs",
      record_id: id1,
      type: "upsert",
      payload: { id: id1, amount_ml: 500 },
      created_at: "2026-12-28T17:00:00Z",
    });
    queue = enqueueOutboxOperation(queue, {
      entity: "water_logs",
      record_id: id2,
      type: "upsert",
      payload: { id: id2, amount_ml: 250 },
      created_at: "2026-12-28T17:01:00Z",
    });

    let attempts = 0;
    const offlinePass = await flushOutbox(
      queue,
      async () => {
        attempts += 1;
        throw new Error("Dispositivo sin conexión");
      },
      { stopOnError: true, now: () => "2026-12-28T17:02:00Z" }
    );

    assert.equal(attempts, 1);
    assert.equal(offlinePass.failed.length, 1);
    assert.equal(offlinePass.queue.length, 2);
    assert.equal(offlinePass.queue[0]?.retry_count, 1);
    assert.equal(offlinePass.queue[1]?.retry_count, 0);

    // Con maxRetries = 1, la primera operación se omite y la segunda se sincroniza.
    const cappedPass = await flushOutbox(offlinePass.queue, async () => undefined, {
      maxRetries: 1,
    });

    assert.equal(cappedPass.skippedIds.length, 1);
    assert.equal(cappedPass.syncedIds.length, 1);
    assert.equal(cappedPass.queue.length, 1);
    assert.equal(cappedPass.queue[0]?.record_id, id1);
  });
});
