import { z } from "zod";
import { createClientId, isoDateTimeSchema, uuidV4Schema } from "../domain/schemas.ts";

/**
 * Motor puro de cola outbox idempotente para NutriTrack.
 * Sin dependencias de React Native, Expo ni red.
 */

export const OUTBOX_ENTITIES = [
  "goal_configs",
  "recipes",
  "pantry_items",
  "meal_logs",
  "water_logs",
  "bowel_logs",
  "weight_logs",
  "meal_plan_entries",
] as const;

export type OutboxEntity = (typeof OUTBOX_ENTITIES)[number];

export const OUTBOX_OPERATION_TYPES = ["upsert", "patch", "delete"] as const;

export type OutboxOperationType = (typeof OUTBOX_OPERATION_TYPES)[number];

export type OutboxPayload = Record<string, unknown>;

export interface OutboxOperation {
  id: string;
  entity: OutboxEntity;
  record_id: string;
  type: OutboxOperationType;
  payload?: OutboxPayload;
  created_at: string;
  updated_at: string;
  retry_count: number;
  last_error?: string;
  synced_remotely: boolean;
}

export interface EnqueueOutboxInput {
  id?: string;
  entity: OutboxEntity;
  record_id: string;
  type: OutboxOperationType;
  payload?: OutboxPayload;
  created_at?: string;
  /**
   * Indica si el registro ya existía previamente en el servidor remoto.
   * Por defecto es `false` para `upsert` (alta local) y `true` para `patch`/`delete`.
   */
  synced_remotely?: boolean;
}

export type OutboxSender = (operation: OutboxOperation) => Promise<void>;

export interface FlushOutboxOptions {
  /** Límite máximo de reintentos previos permitidos antes de omitir la operación. */
  maxRetries?: number;
  /** Detiene el barrido al primer error (útil cuando se detecta pérdida de red). */
  stopOnError?: boolean;
  /** Reloj inyectable para pruebas deterministas. */
  now?: () => string;
}

export interface FlushOutboxFailure {
  id: string;
  error: string;
}

export interface FlushOutboxResult {
  queue: OutboxOperation[];
  syncedIds: string[];
  failed: FlushOutboxFailure[];
  skippedIds: string[];
}

const outboxPayloadSchema = z.record(z.string(), z.unknown());

export const outboxEntitySchema = z.enum(OUTBOX_ENTITIES, {
  error: "La entidad de sincronización no es válida.",
});

export const outboxOperationTypeSchema = z.enum(OUTBOX_OPERATION_TYPES, {
  error: "El tipo de operación de sincronización no es válido.",
});

export const outboxOperationSchema = z
  .object({
    id: uuidV4Schema,
    entity: outboxEntitySchema,
    record_id: uuidV4Schema,
    type: outboxOperationTypeSchema,
    payload: outboxPayloadSchema.optional(),
    created_at: isoDateTimeSchema,
    updated_at: isoDateTimeSchema,
    retry_count: z.number().int().min(0),
    last_error: z.string().max(300).optional(),
    synced_remotely: z.boolean(),
  })
  .superRefine((op, ctx) => {
    if ((op.type === "upsert" || op.type === "patch") && (!op.payload || Object.keys(op.payload).length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Las operaciones upsert y patch requieren un payload con al menos un campo.",
        path: ["payload"],
      });
    }
  });

export const outboxQueueSchema = z.array(outboxOperationSchema);

const enqueueInputSchema = z
  .object({
    id: uuidV4Schema.optional(),
    entity: outboxEntitySchema,
    record_id: uuidV4Schema,
    type: outboxOperationTypeSchema,
    payload: outboxPayloadSchema.optional(),
    created_at: isoDateTimeSchema.optional(),
    synced_remotely: z.boolean().optional(),
  })
  .superRefine((op, ctx) => {
    if ((op.type === "upsert" || op.type === "patch") && (!op.payload || Object.keys(op.payload).length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Las operaciones upsert y patch requieren un payload con al menos un campo.",
        path: ["payload"],
      });
    }
  });

/**
 * Sanitiza un mensaje de error para evitar filtrar stack traces o detalles internos.
 */
function sanitizeErrorMessage(errorMessage: string): string {
  const firstLine = errorMessage
    .split(/\r?\n/)[0]
    ?.trim();

  if (!firstLine) {
    return "No se pudo sincronizar la operación.";
  }

  return firstLine.slice(0, 300);
}

function extractSafeErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return sanitizeErrorMessage(error.message);
  }
  if (typeof error === "string" && error.trim().length > 0) {
    return sanitizeErrorMessage(error);
  }
  return "No se pudo sincronizar la operación.";
}

/**
 * Encola una operación con compactación idempotente por `(entity, record_id)`.
 * Mantiene el orden FIFO y no muta el arreglo de entrada.
 */
export function enqueueOutboxOperation(
  queue: readonly OutboxOperation[],
  input: EnqueueOutboxInput
): OutboxOperation[] {
  const parsed = enqueueInputSchema.safeParse(input);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => issue.message).join(" ");
    throw new Error(`Operación outbox inválida: ${details}`);
  }

  const op = parsed.data;
  const timestamp = op.created_at ?? new Date().toISOString();
  const existingIndex = queue.findIndex(
    (item) => item.entity === op.entity && item.record_id === op.record_id
  );

  if (existingIndex === -1) {
    const defaultSyncedRemotely = op.type !== "upsert";
    const created: OutboxOperation = {
      id: op.id ?? createClientId(),
      entity: op.entity,
      record_id: op.record_id,
      type: op.type,
      payload: op.type === "delete" ? undefined : { ...op.payload },
      created_at: timestamp,
      updated_at: timestamp,
      retry_count: 0,
      synced_remotely: op.synced_remotely ?? defaultSyncedRemotely,
    };
    return [...queue, created];
  }

  const existing = queue[existingIndex];
  if (!existing) {
    return [...queue];
  }

  // Caso especial: upsert local nunca sincronizado + delete -> se cancela por completo.
  if (existing.type === "upsert" && op.type === "delete" && !existing.synced_remotely) {
    return queue.filter((_, index) => index !== existingIndex);
  }

  let compacted: OutboxOperation;

  if (existing.type === "upsert" && op.type === "patch") {
    compacted = {
      ...existing,
      type: "upsert",
      payload: { ...existing.payload, ...op.payload },
      updated_at: timestamp,
      retry_count: 0,
      last_error: undefined,
    };
  } else if (existing.type === "upsert" && op.type === "upsert") {
    compacted = {
      ...existing,
      type: "upsert",
      payload: { ...existing.payload, ...op.payload },
      updated_at: timestamp,
      retry_count: 0,
      last_error: undefined,
      synced_remotely: existing.synced_remotely || Boolean(op.synced_remotely),
    };
  } else if (existing.type === "upsert" && op.type === "delete") {
    compacted = {
      ...existing,
      type: "delete",
      payload: undefined,
      updated_at: timestamp,
      retry_count: 0,
      last_error: undefined,
      synced_remotely: true,
    };
  } else if (existing.type === "patch" && op.type === "patch") {
    compacted = {
      ...existing,
      type: "patch",
      payload: { ...existing.payload, ...op.payload },
      updated_at: timestamp,
      retry_count: 0,
      last_error: undefined,
    };
  } else if (existing.type === "patch" && op.type === "upsert") {
    compacted = {
      ...existing,
      type: "upsert",
      payload: { ...existing.payload, ...op.payload },
      updated_at: timestamp,
      retry_count: 0,
      last_error: undefined,
      synced_remotely: true,
    };
  } else if (existing.type === "patch" && op.type === "delete") {
    compacted = {
      ...existing,
      type: "delete",
      payload: undefined,
      updated_at: timestamp,
      retry_count: 0,
      last_error: undefined,
      synced_remotely: true,
    };
  } else if (existing.type === "delete" && op.type === "upsert") {
    compacted = {
      ...existing,
      type: "upsert",
      payload: { ...op.payload },
      updated_at: timestamp,
      retry_count: 0,
      last_error: undefined,
      synced_remotely: true,
    };
  } else {
    // delete + delete (idempotente) o delete + patch (ignora patch sobre borrado pendiente)
    compacted = {
      ...existing,
      updated_at: timestamp,
    };
  }

  const nextQueue = [...queue];
  nextQueue[existingIndex] = compacted;
  return nextQueue;
}

/**
 * Elimina de la cola una operación ya sincronizada.
 */
export function markOperationSynced(
  queue: readonly OutboxOperation[],
  opId: string
): OutboxOperation[] {
  return queue.filter((item) => item.id !== opId);
}

/**
 * Registra un fallo en una operación incrementando su contador de reintentos
 * y preservando el orden FIFO de la cola.
 */
export function markOperationFailed(
  queue: readonly OutboxOperation[],
  opId: string,
  errorMessage: string,
  updatedAt: string = new Date().toISOString()
): OutboxOperation[] {
  const safeError = sanitizeErrorMessage(errorMessage);
  return queue.map((item) => {
    if (item.id !== opId) {
      return item;
    }
    return {
      ...item,
      retry_count: item.retry_count + 1,
      last_error: safeError,
      updated_at: updatedAt,
    };
  });
}

/**
 * Envía en orden FIFO las operaciones pendientes mediante el `sender` inyectado.
 * Soporta sincronización parcial, reintentos y corte temprano ante fallo de red.
 */
export async function flushOutbox(
  queue: readonly OutboxOperation[],
  sender: OutboxSender,
  options: FlushOutboxOptions = {}
): Promise<FlushOutboxResult> {
  const { maxRetries, stopOnError = false, now = () => new Date().toISOString() } = options;

  let currentQueue: OutboxOperation[] = [...queue];
  const syncedIds: string[] = [];
  const failed: FlushOutboxFailure[] = [];
  const skippedIds: string[] = [];

  for (const operation of queue) {
    if (maxRetries !== undefined && operation.retry_count >= maxRetries) {
      skippedIds.push(operation.id);
      continue;
    }

    try {
      await sender(operation);
      currentQueue = markOperationSynced(currentQueue, operation.id);
      syncedIds.push(operation.id);
    } catch (error: unknown) {
      const safeMessage = extractSafeErrorMessage(error);
      currentQueue = markOperationFailed(currentQueue, operation.id, safeMessage, now());
      failed.push({ id: operation.id, error: safeMessage });

      if (stopOnError) {
        break;
      }
    }
  }

  return {
    queue: currentQueue,
    syncedIds,
    failed,
    skippedIds,
  };
}
