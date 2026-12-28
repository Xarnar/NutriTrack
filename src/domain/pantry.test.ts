import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  convertQuantity,
  getPantryAlerts,
  normalizeIngredientName,
} from "./pantry.ts";
import { createClientId } from "./schemas.ts";
import type { PantryItem } from "./types.ts";

describe("normalizeIngredientName", () => {
  it("convierte a minúsculas, quita tildes, hace trim y colapsa espacios", () => {
    assert.equal(normalizeIngredientName("  Atún   en   Agua  "), "atun en agua");
    assert.equal(normalizeIngredientName("Espárragos   Verdes"), "esparragos verdes");
    assert.equal(normalizeIngredientName("Piña"), "pina");
    assert.equal(normalizeIngredientName("PECHUGA DE POLLO"), "pechuga de pollo");
  });
});

describe("convertQuantity", () => {
  it("convierte unidades métricas compatibles y devuelve null si no son compatibles", () => {
    assert.equal(convertQuantity(500, "g", "G"), 500);
    assert.equal(convertQuantity(1.5, "kg", "g"), 1500);
    assert.equal(convertQuantity(250, "ml", "l"), 0.25);
    assert.equal(convertQuantity(2, "unidad", "g"), null);
  });
});

describe("getPantryAlerts", () => {
  it("clasifica expired, expiring_soon y low_stock ignorando archivados", () => {
    const items: PantryItem[] = [
      {
        id: createClientId(),
        name: "Yogur natural",
        quantity: 1,
        unit: "unidad",
        low_stock_threshold: 2,
        expires_at: "2026-12-26",
        status: "low",
      },
      {
        id: createClientId(),
        name: "Espinaca fresca",
        quantity: 150,
        unit: "g",
        low_stock_threshold: 100,
        expires_at: "2026-12-30",
        status: "available",
      },
      {
        id: createClientId(),
        name: "Leche entera",
        quantity: 200,
        unit: "ml",
        low_stock_threshold: 500,
        expires_at: "2026-12-31", // exactamente a 3 días
        status: "available",
      },
      {
        id: createClientId(),
        name: "Arroz blanco",
        quantity: 1000,
        unit: "g",
        low_stock_threshold: 300,
        expires_at: "2027-06-01",
        status: "available",
      },
      {
        id: createClientId(),
        name: "Huevos",
        quantity: 0,
        unit: "unidad",
        low_stock_threshold: 4,
        expires_at: "2026-12-20", // sin stock: solo low_stock, no vencido en alacena
        status: "out",
      },
      {
        id: createClientId(),
        name: "Producto archivado",
        quantity: 1,
        unit: "unidad",
        low_stock_threshold: 5,
        expires_at: "2026-12-01",
        status: "archived",
      },
    ];

    const alerts = getPantryAlerts(items, "2026-12-28", 3);

    assert.deepEqual(
      alerts.expired.map((item) => item.name),
      ["Yogur natural"]
    );
    assert.deepEqual(
      alerts.expiring_soon.map((item) => item.name),
      ["Espinaca fresca", "Leche entera"]
    );
    assert.deepEqual(
      alerts.low_stock.map((item) => item.name),
      ["Huevos", "Yogur natural", "Leche entera"]
    );
  });
});
