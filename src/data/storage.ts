import AsyncStorage from "@react-native-async-storage/async-storage";
import type { z } from "zod";

/**
 * Capa ligera de almacenamiento local JSON con validación opcional Zod
 * y manejo seguro de errores (sin filtrar stack traces a la UI).
 */

export interface StorageAdapter {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export type StorageResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface GetJsonOptions<T> {
  schema?: z.ZodType<T>;
  adapter?: StorageAdapter;
}

export interface SetJsonOptions<T> {
  schema?: z.ZodType<T>;
  adapter?: StorageAdapter;
}

const defaultAdapter: StorageAdapter = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
};

function isSsrWithoutStorage(): boolean {
  if (typeof window !== "undefined") {
    return false;
  }
  // En Node.js 21+ `navigator` existe globalmente sin `window`;
  // solo en React Native nativo `navigator.product === "ReactNative"`.
  return typeof navigator === "undefined" || navigator.product !== "ReactNative";
}

function normalizeStorageKey(key: string): string | null {
  const trimmed = key.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Lee y deserializa un valor JSON del almacenamiento local.
 * Si se pasa `schema`, valida la estructura antes de devolver el dato.
 */
export async function getJson<T>(
  key: string,
  options: GetJsonOptions<T> = {}
): Promise<StorageResult<T | null>> {
  const safeKey = normalizeStorageKey(key);
  if (!safeKey) {
    return { ok: false, error: "La clave de almacenamiento local no puede estar vacía." };
  }

  if (!options.adapter && isSsrWithoutStorage()) {
    return { ok: true, data: null };
  }

  const adapter = options.adapter ?? defaultAdapter;

  let raw: string | null;
  try {
    raw = await adapter.getItem(safeKey);
  } catch {
    return { ok: false, error: "No se pudo leer el almacenamiento local." };
  }

  if (raw === null) {
    return { ok: true, data: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "Los datos guardados localmente están dañados o incompletos." };
  }

  if (options.schema) {
    const validated = options.schema.safeParse(parsed);
    if (!validated.success) {
      return {
        ok: false,
        error: "Los datos guardados localmente no cumplen el formato esperado.",
      };
    }
    return { ok: true, data: validated.data };
  }

  return { ok: true, data: parsed as T };
}

/**
 * Valida opcionalmente con Zod y serializa un valor JSON en el almacenamiento local.
 */
export async function setJson<T>(
  key: string,
  value: T,
  options: SetJsonOptions<T> = {}
): Promise<StorageResult<void>> {
  const safeKey = normalizeStorageKey(key);
  if (!safeKey) {
    return { ok: false, error: "La clave de almacenamiento local no puede estar vacía." };
  }

  let valueToStore: T = value;
  if (options.schema) {
    const validated = options.schema.safeParse(value);
    if (!validated.success) {
      return {
        ok: false,
        error: "Los datos a guardar no cumplen el formato esperado.",
      };
    }
    valueToStore = validated.data;
  }

  if (!options.adapter && isSsrWithoutStorage()) {
    return { ok: true, data: undefined };
  }

  let serialized: string;
  try {
    serialized = JSON.stringify(valueToStore);
  } catch {
    return { ok: false, error: "No se pudieron serializar los datos para guardado local." };
  }

  const adapter = options.adapter ?? defaultAdapter;

  try {
    await adapter.setItem(safeKey, serialized);
    return { ok: true, data: undefined };
  } catch {
    return { ok: false, error: "No se pudieron guardar los datos en el almacenamiento local." };
  }
}

/**
 * Elimina una clave del almacenamiento local de forma segura.
 */
export async function removeJson(
  key: string,
  adapter: StorageAdapter = defaultAdapter
): Promise<StorageResult<void>> {
  const safeKey = normalizeStorageKey(key);
  if (!safeKey) {
    return { ok: false, error: "La clave de almacenamiento local no puede estar vacía." };
  }

  if (adapter === defaultAdapter && isSsrWithoutStorage()) {
    return { ok: true, data: undefined };
  }

  try {
    await adapter.removeItem(safeKey);
    return { ok: true, data: undefined };
  } catch {
    return { ok: false, error: "No se pudo limpiar la clave en el almacenamiento local." };
  }
}
