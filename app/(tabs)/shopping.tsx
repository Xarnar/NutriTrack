import React, { useMemo, useState } from "react";
import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { PlanRecipeModal } from "@/components/PlanRecipeModal";
import { ScreenContainer } from "@/components/ScreenContainer";
import { generateShoppingList } from "@/domain/shopping";
import type { MealPlanEntry, Recipe } from "@/domain/types";
import { useNutriTrack } from "@/state/NutriTrackProvider";
import { getShoppingItemKey } from "@/state/storeCore";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing, TOUCH_TARGET_MIN, typeScale } from "@/theme/tokens";
import {
  formatIsoDateShort,
  formatOutboxStatus,
  formatQuantity,
  MEAL_TYPE_LABELS,
} from "@/utils/formatters";

const SLOT_ORDER = {
  breakfast: 0,
  lunch: 1,
  dinner: 2,
  snack: 3,
} as const;

export default function ShoppingScreen() {
  const { colors } = useTheme();
  const {
    isHydrated,
    storageError,
    recipes,
    pantryItems,
    mealPlanEntries,
    checkedShoppingKeys,
    pendingOutboxCount,
    todayDateISO,
    addMealPlanEntry,
    deleteMealPlanEntry,
    toggleShoppingKey,
    clearCheckedShoppingKeys,
    moveCheckedShoppingToPantry,
    refreshData,
  } = useNutriTrack();

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeRecipes = useMemo(
    () => recipes.filter((item) => item.status === "active"),
    [recipes]
  );

  const recipeById = useMemo(() => {
    const map = new Map<string, Recipe>();
    for (const recipe of recipes) {
      map.set(recipe.id, recipe);
    }
    return map;
  }, [recipes]);

  const plannedEntries = useMemo(
    () =>
      mealPlanEntries
        .filter((entry) => entry.status === "planned")
        .slice()
        .sort((a, b) => {
          const byDate = a.planned_date.localeCompare(b.planned_date);
          if (byDate !== 0) return byDate;
          return SLOT_ORDER[a.meal_slot] - SLOT_ORDER[b.meal_slot];
        }),
    [mealPlanEntries]
  );

  const shoppingItems = useMemo(
    () => generateShoppingList(mealPlanEntries, recipes, pantryItems),
    [mealPlanEntries, recipes, pantryItems]
  );

  const checkedSet = useMemo(
    () => new Set(checkedShoppingKeys),
    [checkedShoppingKeys]
  );

  const checkedShoppingItems = useMemo(
    () =>
      shoppingItems.filter((item) =>
        checkedSet.has(getShoppingItemKey(item.normalized_name, item.unit))
      ),
    [shoppingItems, checkedSet]
  );

  const remainingCount = shoppingItems.length - checkedShoppingItems.length;

  const handleRemovePlan = (entry: MealPlanEntry) => {
    const recipeName = recipeById.get(entry.recipe_id)?.name ?? "Comida";
    const result = deleteMealPlanEntry(entry.id);
    if (result.ok) {
      setFeedback(`Se quitó «${recipeName}» del plan de comidas.`);
    } else {
      setFeedback(result.error);
    }
  };

  const handleToggleItem = (normalizedName: string, unit: string) => {
    const key = getShoppingItemKey(normalizedName, unit);
    toggleShoppingKey(key);
  };

  const handleMoveCheckedToPantry = () => {
    const result = moveCheckedShoppingToPantry(checkedShoppingItems);
    if (result.ok) {
      setFeedback(
        `${result.data} ${result.data === 1 ? "artículo pasado" : "artículos pasados"} a tu despensa.`
      );
    } else {
      setFeedback(result.error);
    }
  };

  const handleClearChecked = () => {
    clearCheckedShoppingKeys();
    setFeedback("Se desmarcaron los artículos seleccionados.");
  };

  return (
    <ScreenContainer
      title="Compras"
      subtitle="Plan de comidas y lista automática de faltantes lista para usar sin conexión."
      onRefresh={refreshData}
      rightAction={
        <Pressable
          onPress={() => setPlanModalOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Añadir receta al plan de comidas"
          style={[styles.addButton, { backgroundColor: colors.primary }]}
        >
          <Feather name="plus" size={18} color={colors.primaryText} />
          <Text style={[typeScale.label, { color: colors.primaryText }]}>
            Planificar
          </Text>
        </Pressable>
      }
    >
      {storageError ? (
        <Card tone="default" style={{ borderColor: colors.danger }}>
          <Text
            accessibilityRole="alert"
            style={[typeScale.caption, { color: colors.danger }]}
          >
            {storageError}
          </Text>
        </Card>
      ) : null}

      <View style={styles.metaBar}>
        <Badge
          label={`${plannedEntries.length} en plan`}
          variant="primary"
        />
        <Badge
          label={`${remainingCount} por comprar`}
          variant={remainingCount > 0 ? "accent" : "neutral"}
        />
        <Badge label={formatOutboxStatus(pendingOutboxCount)} variant="neutral" />
      </View>

      {feedback ? (
        <Card tone="primary" style={styles.feedbackCard}>
          <Text style={[typeScale.caption, { color: colors.primary, flex: 1 }]}>
            {feedback}
          </Text>
          <Pressable
            onPress={() => setFeedback(null)}
            accessibilityRole="button"
            accessibilityLabel="Ocultar aviso"
            style={styles.feedbackDismiss}
          >
            <Feather name="x" size={16} color={colors.primary} />
          </Pressable>
        </Card>
      ) : null}

      {!isHydrated ? (
        <Card>
          <Text style={[typeScale.body, { color: colors.textMuted }]}>
            Cargando tu plan y lista de compras…
          </Text>
        </Card>
      ) : (
        <>
          {/* Sección compacta: Plan de comidas */}
          <Card style={styles.planCard}>
            <View style={styles.rowBetween}>
              <View style={styles.planHeaderText}>
                <Text style={[typeScale.section, { color: colors.text }]}>
                  Plan de comidas
                </Text>
                <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                  Agrega recetas por fecha y momento para calcular qué te falta comprar.
                </Text>
              </View>
              <Pressable
                onPress={() => setPlanModalOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Añadir comida al plan"
                style={[
                  styles.inlineAction,
                  {
                    backgroundColor: colors.primarySoft,
                    borderColor: colors.primary,
                  },
                ]}
              >
                <Feather name="calendar" size={14} color={colors.primary} />
                <Text
                  style={[
                    typeScale.caption,
                    { color: colors.primary, fontWeight: "600" },
                  ]}
                >
                  Añadir
                </Text>
              </Pressable>
            </View>

            {plannedEntries.length === 0 ? (
              <Text style={[typeScale.body, { color: colors.textMuted }]}>
                {activeRecipes.length === 0
                  ? "Aún no tienes recetas creadas. Crea una receta en la pestaña Recetas para poder planificarla."
                  : "Todavía no has planificado comidas. Toca «Añadir» para incluir tus próximas recetas."}
              </Text>
            ) : (
              <View style={styles.planList}>
                {plannedEntries.map((entry) => {
                  const recipe = recipeById.get(entry.recipe_id);
                  return (
                    <View
                      key={entry.id}
                      style={[
                        styles.planRow,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <View style={styles.planRowInfo}>
                        <Text style={[typeScale.label, { color: colors.text }]}>
                          {recipe ? recipe.name : "Receta eliminada"}
                        </Text>
                        <Text
                          style={[
                            typeScale.caption,
                            { color: colors.textMuted },
                          ]}
                        >
                          {formatIsoDateShort(entry.planned_date)} ·{" "}
                          {MEAL_TYPE_LABELS[entry.meal_slot]} ·{" "}
                          {formatQuantity(entry.servings)}{" "}
                          {entry.servings === 1 ? "porción" : "porciones"}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => handleRemovePlan(entry)}
                        accessibilityRole="button"
                        accessibilityLabel={`Quitar ${recipe?.name ?? "comida"} del plan`}
                        style={[
                          styles.removePlanButton,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Feather name="trash-2" size={16} color={colors.danger} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
          </Card>

          {/* Lista de compras en modo supermercado */}
          <View style={styles.shoppingSection}>
            <View style={styles.rowBetween}>
              <Text style={[typeScale.section, { color: colors.text }]}>
                Lista de compras ({shoppingItems.length})
              </Text>
              {checkedShoppingItems.length > 0 ? (
                <Text style={[typeScale.caption, { color: colors.primary }]}>
                  {checkedShoppingItems.length} marcado
                  {checkedShoppingItems.length === 1 ? "" : "s"}
                </Text>
              ) : null}
            </View>

            {shoppingItems.length === 0 ? (
              <EmptyState
                icon="check-square"
                title={
                  plannedEntries.length === 0
                    ? "No hay artículos pendientes por comprar"
                    : "¡Ya tienes todo en tu despensa!"
                }
                description={
                  plannedEntries.length === 0
                    ? "Planifica una o más recetas arriba y NutriTrack restará automáticamente lo que ya tienes en tu despensa."
                    : "Tu despensa cubre todos los ingredientes de las recetas planificadas actualmente."
                }
                hint="Los artículos marcados en modo supermercado se guardan localmente sin conexión."
              />
            ) : (
              <>
                {checkedShoppingItems.length > 0 ? (
                  <Card tone="primary" style={styles.bulkActionsCard}>
                    <View style={styles.bulkActionsRow}>
                      <Pressable
                        onPress={handleMoveCheckedToPantry}
                        accessibilityRole="button"
                        accessibilityLabel="Pasar artículos comprados a la despensa"
                        style={[
                          styles.moveToPantryButton,
                          { backgroundColor: colors.primary },
                        ]}
                      >
                        <Feather
                          name="package"
                          size={16}
                          color={colors.primaryText}
                        />
                        <Text
                          style={[
                            typeScale.label,
                            { color: colors.primaryText },
                          ]}
                        >
                          Pasar comprados a despensa ({checkedShoppingItems.length})
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={handleClearChecked}
                        accessibilityRole="button"
                        accessibilityLabel="Desmarcar todos los artículos"
                        style={[
                          styles.clearCheckedButton,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Text style={[typeScale.label, { color: colors.text }]}>
                          Desmarcar
                        </Text>
                      </Pressable>
                    </View>
                  </Card>
                ) : null}

                <View style={styles.shoppingList}>
                  {shoppingItems.map((item) => {
                    const key = getShoppingItemKey(
                      item.normalized_name,
                      item.unit
                    );
                    const checked = checkedSet.has(key);

                    return (
                      <Pressable
                        key={key}
                        onPress={() =>
                          handleToggleItem(item.normalized_name, item.unit)
                        }
                        accessibilityRole="checkbox"
                        accessibilityLabel={`${checked ? "Desmarcar" : "Marcar como comprado"} ${item.name}, ${formatQuantity(item.missing_quantity)} ${item.unit}`}
                        accessibilityState={{ checked }}
                        style={[
                          styles.shoppingRow,
                          {
                            backgroundColor: checked
                              ? colors.surfaceMuted
                              : colors.surface,
                            borderColor: checked
                              ? colors.primary
                              : colors.border,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.checkboxBox,
                            {
                              backgroundColor: checked
                                ? colors.primary
                                : colors.surfaceMuted,
                              borderColor: checked
                                ? colors.primary
                                : colors.border,
                            },
                          ]}
                        >
                          {checked ? (
                            <Feather
                              name="check"
                              size={16}
                              color={colors.primaryText}
                            />
                          ) : null}
                        </View>

                        <View style={styles.shoppingItemText}>
                          <Text
                            style={[
                              typeScale.section,
                              {
                                color: checked ? colors.textMuted : colors.text,
                                textDecorationLine: checked
                                  ? "line-through"
                                  : "none",
                              },
                            ]}
                          >
                            {item.name}
                          </Text>
                          <Text
                            style={[
                              typeScale.caption,
                              { color: colors.textMuted },
                            ]}
                          >
                            Necesitas {formatQuantity(item.required_quantity)}{" "}
                            {item.unit}
                            {item.available_quantity > 0
                              ? ` · Tienes ${formatQuantity(item.available_quantity)} ${item.unit}`
                              : ""}
                          </Text>
                        </View>

                        <View style={styles.missingQtyBadge}>
                          <Text
                            style={[
                              typeScale.metric,
                              styles.missingQtyValue,
                              {
                                color: checked
                                  ? colors.textMuted
                                  : colors.accentText,
                              },
                            ]}
                          >
                            {formatQuantity(item.missing_quantity)}
                          </Text>
                          <Text
                            style={[
                              typeScale.caption,
                              { color: colors.textMuted },
                            ]}
                          >
                            {item.unit}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </View>
        </>
      )}

      <PlanRecipeModal
        visible={planModalOpen}
        recipes={activeRecipes}
        defaultDateISO={todayDateISO}
        onClose={() => setPlanModalOpen(false)}
        onAddPlan={(input) => {
          const result = addMealPlanEntry(input);
          if (result.ok) {
            setFeedback(
              `Receta añadida al plan (${formatIsoDateShort(result.data.planned_date)}).`
            );
          }
          return result;
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  addButton: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  metaBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  feedbackCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  feedbackDismiss: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  planCard: {
    gap: spacing.md,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  planHeaderText: {
    flex: 1,
    gap: spacing.xs,
  },
  inlineAction: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  planList: {
    gap: spacing.sm,
  },
  planRow: {
    minHeight: TOUCH_TARGET_MIN + 8,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  planRowInfo: {
    flex: 1,
    gap: 2,
  },
  removePlanButton: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    borderRadius: radii.control,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  shoppingSection: {
    gap: spacing.md,
  },
  bulkActionsCard: {
    paddingVertical: spacing.md,
  },
  bulkActionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  moveToPantryButton: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: spacing.md,
    borderRadius: radii.control,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  clearCheckedButton: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: spacing.md,
    borderRadius: radii.control,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  shoppingList: {
    gap: spacing.sm,
  },
  shoppingRow: {
    minHeight: 64,
    borderWidth: 1,
    borderRadius: radii.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  checkboxBox: {
    width: 28,
    height: 28,
    borderRadius: radii.control,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  shoppingItemText: {
    flex: 1,
    gap: 2,
  },
  missingQtyBadge: {
    alignItems: "flex-end",
    justifyContent: "center",
  },
  missingQtyValue: {
    fontSize: 20,
    lineHeight: 24,
  },
});
