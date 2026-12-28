import type { MealType, PantryItemStatus, RecipeDifficulty } from "@/domain/types";

export const MEAL_TYPE_LABELS: Readonly<Record<MealType, string>> = {
  breakfast: "Desayuno",
  lunch: "Almuerzo",
  dinner: "Cena",
  snack: "Snack",
};

export const RECIPE_DIFFICULTY_LABELS: Readonly<Record<RecipeDifficulty, string>> = {
  quick: "Rápida",
  medium: "Media",
  elaborate: "Elaborada",
};

export const PANTRY_STATUS_LABELS: Readonly<Record<PantryItemStatus, string>> = {
  available: "Disponible",
  low: "Stock bajo",
  out: "Agotado",
  archived: "Archivado",
};

export interface BowelScaleOption {
  value: number;
  shortLabel: string;
  description: string;
}

export const BOWEL_SCALE_OPTIONS: readonly BowelScaleOption[] = [
  { value: 1, shortLabel: "Tipo 1", description: "Muy dura, separada" },
  { value: 2, shortLabel: "Tipo 2", description: "Firme, con bultos" },
  { value: 3, shortLabel: "Tipo 3", description: "Formada, con grietas" },
  { value: 4, shortLabel: "Tipo 4", description: "Suave y lisa (equilibrada)" },
  { value: 5, shortLabel: "Tipo 5", description: "Blanda, trozos definidos" },
  { value: 6, shortLabel: "Tipo 6", description: "Muy blanda, pastosa" },
  { value: 7, shortLabel: "Tipo 7", description: "Líquida" },
];

export function getBowelScaleInfo(scale: number): BowelScaleOption {
  return (
    BOWEL_SCALE_OPTIONS.find((item) => item.value === scale) ?? {
      value: scale,
      shortLabel: `Tipo ${scale}`,
      description: "Registro personal",
    }
  );
}

/**
 * Parsea un número ingresado por usuario aceptando coma o punto decimal.
 * Devuelve `null` si está vacío o no es un número finito válido.
 */
export function parseDecimalInput(raw: string): number | null {
  const normalized = raw.trim().replace(",", ".");
  if (normalized.length === 0) {
    return null;
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/**
 * Formatea una hora legible (HH:mm) a partir de una fecha ISO.
 */
export function formatTimeShort(isoDateTime: string): string {
  const date = new Date(isoDateTime);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

/**
 * Formatea una fecha corta en español (ej. "28 dic · 14:30").
 */
export function formatDateTimeShort(isoDateTime: string): string {
  const date = new Date(isoDateTime);
  if (Number.isNaN(date.getTime())) {
    return isoDateTime.slice(0, 10);
  }
  const months = [
    "ene",
    "feb",
    "mar",
    "abr",
    "may",
    "jun",
    "jul",
    "ago",
    "sep",
    "oct",
    "nov",
    "dic",
  ];
  const day = date.getDate();
  const month = months[date.getMonth()] ?? "";
  const time = formatTimeShort(isoDateTime);
  return `${day} ${month} · ${time}`;
}

export function formatOutboxStatus(pendingCount: number): string {
  if (pendingCount === 0) {
    return "Local · Sin pendientes";
  }
  if (pendingCount === 1) {
    return "Local · 1 en cola";
  }
  return `Local · ${pendingCount} en cola`;
}

/**
 * Formatea una fecha ISO calendario (AAAA-MM-DD) a formato corto en español (ej. "28 dic").
 */
export function formatIsoDateShort(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split("-");
  if (parts.length !== 3) {
    return isoDate;
  }
  const day = Number(parts[2]);
  const monthIndex = Number(parts[1]) - 1;
  const months = [
    "ene",
    "feb",
    "mar",
    "abr",
    "may",
    "jun",
    "jul",
    "ago",
    "sep",
    "oct",
    "nov",
    "dic",
  ];
  const month = months[monthIndex];
  if (!Number.isFinite(day) || !month) {
    return isoDate.slice(0, 10);
  }
  return `${day} ${month}`;
}

/**
 * Formatea una fecha ISO calendario (AAAA-MM-DD) a formato largo legible en español (ej. "Lunes, 28 de diciembre").
 */
export function formatTodayDateLabel(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split("-");
  if (parts.length !== 3) {
    return isoDate;
  }
  const year = Number(parts[0]);
  const monthIndex = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (!Number.isFinite(year) || !Number.isFinite(monthIndex) || !Number.isFinite(day)) {
    return isoDate.slice(0, 10);
  }
  const date = new Date(year, monthIndex, day);
  if (Number.isNaN(date.getTime())) {
    return isoDate.slice(0, 10);
  }

  const weekdays = [
    "Domingo",
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
  ];
  const months = [
    "enero",
    "febrero",
    "marzo",
    "abril",
    "mayo",
    "junio",
    "julio",
    "agosto",
    "septiembre",
    "octubre",
    "noviembre",
    "diciembre",
  ];

  const weekday = weekdays[date.getDay()];
  const month = months[date.getMonth()];
  if (!weekday || !month) {
    return isoDate.slice(0, 10);
  }
  return `${weekday}, ${day} de ${month}`;
}

/**
 * Formatea cantidades numéricas eliminando ceros decimales innecesarios (ej. 2.5 -> "2.5", 2.0 -> "2").
 */
export function formatQuantity(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}
