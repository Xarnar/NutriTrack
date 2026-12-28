import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FOOD_CATALOG,
  FOOD_CATALOG_NOTICE,
  normalizeFoodQuery,
  searchFoodCatalog,
} from "./foodCatalog.ts";
import { MEAL_TYPES } from "./types.ts";

describe("FOOD_CATALOG", () => {
  it("contiene ~40 alimentos curados con datos válidos y no negativos", () => {
    assert.ok(
      FOOD_CATALOG.length >= 38 && FOOD_CATALOG.length <= 50,
      `Se esperaban ~40 alimentos, se encontraron ${FOOD_CATALOG.length}`
    );

    const validMealTypes = new Set<string>(MEAL_TYPES);

    for (const item of FOOD_CATALOG) {
      assert.ok(item.id.trim().length > 0, "id vacío");
      assert.ok(item.name.trim().length > 0, `nombre vacío en ${item.id}`);
      assert.ok(
        item.servingLabel.trim().length > 0,
        `porción vacía en ${item.id}`
      );
      assert.ok(
        validMealTypes.has(item.defaultMealType),
        `mealType inválido en ${item.id}: ${item.defaultMealType}`
      );

      for (const [field, value] of [
        ["kcal", item.kcal],
        ["protein_g", item.protein_g],
        ["carbs_g", item.carbs_g],
        ["fat_g", item.fat_g],
      ] as const) {
        assert.ok(
          Number.isFinite(value) && value >= 0,
          `${field} debe ser finito y >= 0 en ${item.id} (valor: ${value})`
        );
      }
    }
  });

  it("mantiene unicidad en ids y nombres normalizados", () => {
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();

    for (const item of FOOD_CATALOG) {
      assert.ok(!seenIds.has(item.id), `id duplicado: ${item.id}`);
      seenIds.add(item.id);

      const normalizedName = normalizeFoodQuery(item.name);
      assert.ok(
        !seenNames.has(normalizedName),
        `nombre duplicado al normalizar: ${item.name}`
      );
      seenNames.add(normalizedName);
    }
  });

  it("incluye nota honesta de valores aproximados", () => {
    assert.ok(FOOD_CATALOG_NOTICE.toLowerCase().includes("aproximados"));
    assert.ok(FOOD_CATALOG_NOTICE.toLowerCase().includes("consejo médico"));
  });
});

describe("searchFoodCatalog", () => {
  it("encuentra alimentos ignorando tildes, mayúsculas y espacios extra", () => {
    const platano = searchFoodCatalog("  PLATANO  ");
    assert.ok(platano.some((item) => item.id === "platano-maduro"));

    const brocoli = searchFoodCatalog("brocoli");
    assert.ok(brocoli.some((item) => item.id === "brocoli-cocido"));

    const atun = searchFoodCatalog("atun agua");
    assert.ok(atun.some((item) => item.id === "atun-agua"));

    const mani = searchFoodCatalog("mani");
    assert.ok(mani.some((item) => item.id === "mantequilla-mani"));
  });

  it("prioriza coincidencias que comienzan con la búsqueda", () => {
    const results = searchFoodCatalog("arroz");
    assert.ok(results.length >= 2);
    assert.ok(normalizeFoodQuery(results[0]!.name).startsWith("arroz"));
  });

  it("respeta el límite y maneja consultas vacías o sin resultados", () => {
    assert.equal(searchFoodCatalog("", 5).length, 5);
    assert.equal(searchFoodCatalog("", 0).length, 0);
    assert.deepEqual(searchFoodCatalog("alimento-inexistente-xyz"), []);
  });
});
