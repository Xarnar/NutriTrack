import type { PantryItem } from "./types.ts";

const MS_PER_DAY = 86_400_000;

export interface PantryAlerts {
  expired: PantryItem[];
  expiring_soon: PantryItem[];
  low_stock: PantryItem[];
}

/**
 * Normaliza nombres de ingredientes: minúsculas, trim, sin tildes ni espacios duplicados.
 * Garantiza cruces fiables entre despensa, recetas y lista de compras.
 */
export function normalizeIngredientName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Normaliza unidades de medida para evitar falsos negativos por mayúsculas o tildes.
 */
export function normalizeUnit(unit: string): string {
  return normalizeIngredientName(unit);
}

/**
 * Convierte cantidades entre unidades métricas compatibles (`kg <-> g`, `l <-> ml`).
 * Devuelve `null` si las unidades no son directamente convertibles.
 */
export function convertQuantity(
  quantity: number,
  fromUnit: string,
  toUnit: string
): number | null {
  const from = normalizeUnit(fromUnit);
  const to = normalizeUnit(toUnit);

  if (from === to) {
    return quantity;
  }

  if (from === "kg" && to === "g") {
    return quantity * 1000;
  }
  if (from === "g" && to === "kg") {
    return quantity / 1000;
  }
  if (from === "l" && to === "ml") {
    return quantity * 1000;
  }
  if (from === "ml" && to === "l") {
    return quantity / 1000;
  }

  return null;
}

/**
 * Calcula la diferencia entera en días calendario UTC entre `fromISO` y `toISO` (`to - from`).
 */
export function diffCalendarDays(fromISO: string, toISO: string): number | null {
  const fromParts = fromISO.slice(0, 10).split("-");
  const toParts = toISO.slice(0, 10).split("-");

  if (fromParts.length !== 3 || toParts.length !== 3) {
    return null;
  }

  const fromMs = Date.UTC(
    Number(fromParts[0]),
    Number(fromParts[1]) - 1,
    Number(fromParts[2])
  );
  const toMs = Date.UTC(
    Number(toParts[0]),
    Number(toParts[1]) - 1,
    Number(toParts[2])
  );

  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) {
    return null;
  }

  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

/**
 * Clasifica los productos activos de despensa en vencidos, por vencer y con stock bajo.
 */
export function getPantryAlerts(
  items: readonly PantryItem[],
  todayISO: string,
  expiringSoonDays = 3
): PantryAlerts {
  const safeWindow = Math.max(0, Math.floor(expiringSoonDays));
  const expired: PantryItem[] = [];
  const expiringSoon: PantryItem[] = [];
  const lowStock: PantryItem[] = [];

  for (const item of items) {
    if (item.status === "archived") {
      continue;
    }

    const isLowStock =
      item.status === "low" ||
      item.status === "out" ||
      item.quantity <= item.low_stock_threshold;

    if (isLowStock) {
      lowStock.push(item);
    }

    if (item.expires_at && item.quantity > 0) {
      const daysUntilExpiry = diffCalendarDays(todayISO, item.expires_at);
      if (daysUntilExpiry !== null) {
        if (daysUntilExpiry < 0) {
          expired.push(item);
        } else if (daysUntilExpiry <= safeWindow) {
          expiringSoon.push(item);
        }
      }
    }
  }

  expired.sort((a, b) => (a.expires_at ?? "").localeCompare(b.expires_at ?? ""));
  expiringSoon.sort((a, b) => (a.expires_at ?? "").localeCompare(b.expires_at ?? ""));
  lowStock.sort((a, b) => {
    if (a.quantity !== b.quantity) {
      return a.quantity - b.quantity;
    }
    return normalizeIngredientName(a.name).localeCompare(normalizeIngredientName(b.name));
  });

  return {
    expired,
    expiring_soon: expiringSoon,
    low_stock: lowStock,
  };
}
