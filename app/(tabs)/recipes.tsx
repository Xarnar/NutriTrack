import React, { useMemo, useState } from "react";
import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { PlanRecipeModal } from "@/components/PlanRecipeModal";
import { RecipeFormModal } from "@/components/RecipeFormModal";
import { ScreenContainer } from "@/components/ScreenContainer";
import { suggestRecipesForToday } from "@/domain/recipes";
import {
  RECIPE_DIFFICULTIES,
  type Recipe,
  type RecipeDifficulty,
} from "@/domain/types";
import { useNutriTrack } from "@/state/NutriTrackProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing, TOUCH_TARGET_MIN, typeScale } from "@/theme/tokens";
import {
  formatOutboxStatus,
  formatQuantity,
  RECIPE_DIFFICULTY_LABELS,
} from "@/utils/formatters";

const TIME_FILTERS: readonly { label: string; maxMinutes: number | undefined }[] =
  [
    { label: "Todos", maxMinutes: undefined },
    { label: "≤ 15 min", maxMinutes: 15 },
    { label: "≤ 30 min", maxMinutes: 30 },
    { label: "≤ 60 min", maxMinutes: 60 },
  ];

export default function RecipesScreen() {
  const { colors } = useTheme();
  const {
    isHydrated,
    storageError,
    recipes,
    pantryItems,
    pendingOutboxCount,
    todayDateISO,
    addRecipe,
    updateRecipe,
    deleteRecipe,
    markRecipeCooked,
    addMealPlanEntry,
    refreshData,
  } = useNutriTrack();

  const [maxPrepMinutes, setMaxPrepMinutes] = useState<number | undefined>(
    undefined
  );
  const [difficultyFilter, setDifficultyFilter] = useState<
    RecipeDifficulty | undefined
  >(undefined);
  const [mealPrepOnly, setMealPrepOnly] = useState(false);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [planRecipeId, setPlanRecipeId] = useState<string | null>(null);
  const [expandedRecipeIds, setExpandedRecipeIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeRecipes = useMemo(
    () => recipes.filter((item) => item.status === "active"),
    [recipes]
  );

  const suggestions = useMemo(
    () =>
      suggestRecipesForToday(recipes, pantryItems, {
        maxPrepMinutes,
        difficulty: difficultyFilter,
        mealPrepOnly,
        todayISO: todayDateISO,
        cooldownDays: 7,
      }),
    [
      recipes,
      pantryItems,
      maxPrepMinutes,
      difficultyFilter,
      mealPrepOnly,
      todayDateISO,
    ]
  );

  const hasActiveFilters =
    maxPrepMinutes !== undefined ||
    difficultyFilter !== undefined ||
    mealPrepOnly;

  const resetFilters = () => {
    setMaxPrepMinutes(undefined);
    setDifficultyFilter(undefined);
    setMealPrepOnly(false);
  };

  const openCreateModal = () => {
    setEditingRecipe(null);
    setFormModalOpen(true);
  };

  const openEditModal = (recipe: Recipe) => {
    setEditingRecipe(recipe);
    setFormModalOpen(true);
  };

  const openPlanModal = (recipeId: string) => {
    setPlanRecipeId(recipeId);
    setPlanModalOpen(true);
  };

  const toggleExpandSteps = (recipeId: string) => {
    setExpandedRecipeIds((prev) =>
      prev.includes(recipeId)
        ? prev.filter((id) => id !== recipeId)
        : [...prev, recipeId]
    );
  };

  const handleMarkCooked = (recipe: Recipe) => {
    const result = markRecipeCooked(recipe.id);
    if (result.ok) {
      setFeedback(
        `«${recipe.name}» marcada como cocinada hoy. Se priorizarán otras opciones en la rotación.`
      );
    } else {
      setFeedback(result.error);
    }
  };

  const handleDeleteRecipe = (recipe: Recipe) => {
    const result = deleteRecipe(recipe.id);
    if (result.ok) {
      setFeedback(`Se eliminó «${recipe.name}» de tu recetario.`);
    } else {
      setFeedback(result.error);
    }
  };

  const readyNowCount = suggestions.filter((item) => item.can_cook_now).length;

  return (
    <ScreenContainer
      title="Recetas"
      subtitle="¿Qué puedo cocinar hoy? Cruce con tu despensa, pasos claros y rotación anti-repetición."
      onRefresh={refreshData}
      rightAction={
        <Pressable
          onPress={openCreateModal}
          accessibilityRole="button"
          accessibilityLabel="Crear nueva receta"
          style={[styles.addButton, { backgroundColor: colors.primary }]}
        >
          <Feather name="plus" size={18} color={colors.primaryText} />
          <Text style={[typeScale.label, { color: colors.primaryText }]}>
            Nueva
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
          label={`${activeRecipes.length} ${activeRecipes.length === 1 ? "receta" : "recetas"}`}
          variant="primary"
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

      {/* Bloque protagonista: ¿Qué puedo cocinar hoy? */}
      <Card tone="accent" style={styles.heroCard}>
        <View style={styles.rowBetween}>
          <View style={styles.heroHeaderText}>
            <Text style={[typeScale.title, { color: colors.text }]}>
              ¿Qué puedo cocinar hoy?
            </Text>
            <Text style={[typeScale.caption, { color: colors.textMuted }]}>
              Ordenado por ingredientes en despensa, tiempo disponible y variedad semanal.
            </Text>
          </View>
          {activeRecipes.length > 0 ? (
            <Badge
              label={`${readyNowCount} lista${readyNowCount === 1 ? "" : "s"} hoy`}
              variant="primary"
            />
          ) : null}
        </View>

        {/* Filtro de tiempo */}
        <View style={styles.filterGroup}>
          <Text style={[typeScale.caption, { color: colors.textMuted }]}>
            Tiempo disponible
          </Text>
          <View style={styles.chipRow}>
            {TIME_FILTERS.map((option) => {
              const selected = maxPrepMinutes === option.maxMinutes;
              return (
                <Pressable
                  key={option.label}
                  onPress={() => setMaxPrepMinutes(option.maxMinutes)}
                  accessibilityRole="button"
                  accessibilityLabel={`Filtrar por tiempo ${option.label}`}
                  accessibilityState={{ selected }}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: selected
                        ? colors.primary
                        : colors.surface,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typeScale.caption,
                      {
                        color: selected ? colors.primaryText : colors.text,
                        fontWeight: "600",
                      },
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Filtro de dificultad y meal prep */}
        <View style={styles.filterGroup}>
          <Text style={[typeScale.caption, { color: colors.textMuted }]}>
            Dificultad y preparación
          </Text>
          <View style={styles.chipRow}>
            <Pressable
              onPress={() => setDifficultyFilter(undefined)}
              accessibilityRole="button"
              accessibilityLabel="Todas las dificultades"
              accessibilityState={{ selected: difficultyFilter === undefined }}
              style={[
                styles.filterChip,
                {
                  backgroundColor:
                    difficultyFilter === undefined
                      ? colors.primary
                      : colors.surface,
                  borderColor:
                    difficultyFilter === undefined
                      ? colors.primary
                      : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  typeScale.caption,
                  {
                    color:
                      difficultyFilter === undefined
                        ? colors.primaryText
                        : colors.text,
                    fontWeight: "600",
                  },
                ]}
              >
                Todas
              </Text>
            </Pressable>

            {RECIPE_DIFFICULTIES.map((diff) => {
              const selected = difficultyFilter === diff;
              return (
                <Pressable
                  key={diff}
                  onPress={() => setDifficultyFilter(selected ? undefined : diff)}
                  accessibilityRole="button"
                  accessibilityLabel={`Filtrar dificultad ${RECIPE_DIFFICULTY_LABELS[diff]}`}
                  accessibilityState={{ selected }}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: selected
                        ? colors.primary
                        : colors.surface,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typeScale.caption,
                      {
                        color: selected ? colors.primaryText : colors.text,
                        fontWeight: "600",
                      },
                    ]}
                  >
                    {RECIPE_DIFFICULTY_LABELS[diff]}
                  </Text>
                </Pressable>
              );
            })}

            <Pressable
              onPress={() => setMealPrepOnly((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel="Filtrar recetas aptas para meal prep"
              accessibilityState={{ selected: mealPrepOnly }}
              style={[
                styles.filterChip,
                {
                  backgroundColor: mealPrepOnly
                    ? colors.primary
                    : colors.surface,
                  borderColor: mealPrepOnly ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  typeScale.caption,
                  {
                    color: mealPrepOnly ? colors.primaryText : colors.text,
                    fontWeight: "600",
                  },
                ]}
              >
                Apta para meal prep
              </Text>
            </Pressable>
          </View>
        </View>
      </Card>

      {!isHydrated ? (
        <Card>
          <Text style={[typeScale.body, { color: colors.textMuted }]}>
            Cargando tu recetario local…
          </Text>
        </Card>
      ) : activeRecipes.length === 0 ? (
        <EmptyState
          icon="book-open"
          title="Tu recetario está vacío"
          description="Guarda tus recetas con ingredientes, pasos numerados para aprender a cocinar, tiempo de preparación, dificultad y macros estimados."
          hint="Toca «Nueva» arriba para crear tu primera receta."
        />
      ) : suggestions.length === 0 ? (
        <Card style={styles.emptyFilterCard}>
          <Text style={[typeScale.section, { color: colors.text }]}>
            Ninguna receta coincide con estos filtros
          </Text>
          <Text style={[typeScale.body, { color: colors.textMuted }]}>
            Ajusta el tiempo máximo, la dificultad o desactiva el filtro de meal prep para ver tu recetario.
          </Text>
          {hasActiveFilters ? (
            <Pressable
              onPress={resetFilters}
              accessibilityRole="button"
              accessibilityLabel="Limpiar filtros de recetas"
              style={[
                styles.resetFiltersButton,
                {
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primary,
                },
              ]}
            >
              <Text style={[typeScale.label, { color: colors.primary }]}>
                Ver todas las recetas
              </Text>
            </Pressable>
          ) : null}
        </Card>
      ) : (
        <View style={styles.listSection}>
          {suggestions.map((suggestion) => {
            const { recipe } = suggestion;
            const stepsExpanded = expandedRecipeIds.includes(recipe.id);

            return (
              <Card key={recipe.id} style={styles.recipeCard}>
                {/* Encabezado de receta */}
                <View style={styles.recipeTopRow}>
                  <View style={styles.recipeTitleBlock}>
                    <Text style={[typeScale.title, { color: colors.text }]}>
                      {recipe.name}
                    </Text>
                    {recipe.description.length > 0 ? (
                      <Text
                        style={[typeScale.body, { color: colors.textMuted }]}
                      >
                        {recipe.description}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.recipeIconActions}>
                    <Pressable
                      onPress={() => openEditModal(recipe)}
                      accessibilityRole="button"
                      accessibilityLabel={`Editar receta ${recipe.name}`}
                      style={[
                        styles.iconButton,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Feather name="edit-2" size={16} color={colors.text} />
                    </Pressable>
                    <Pressable
                      onPress={() => handleDeleteRecipe(recipe)}
                      accessibilityRole="button"
                      accessibilityLabel={`Eliminar receta ${recipe.name}`}
                      style={[
                        styles.iconButton,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Feather name="trash-2" size={16} color={colors.danger} />
                    </Pressable>
                  </View>
                </View>

                {/* Metadatos y cobertura */}
                <View style={styles.badgesRow}>
                  <Badge
                    label={
                      suggestion.can_cook_now
                        ? `100% en despensa`
                        : `${suggestion.coverage_percent}% en despensa`
                    }
                    variant={suggestion.can_cook_now ? "primary" : "accent"}
                  />
                  <Badge
                    label={`${recipe.prep_minutes} min`}
                    variant="neutral"
                  />
                  <Badge
                    label={RECIPE_DIFFICULTY_LABELS[recipe.difficulty]}
                    variant="neutral"
                  />
                  {recipe.meal_prep_friendly ? (
                    <Badge label="Meal prep" variant="water" />
                  ) : null}
                  {suggestion.recently_cooked &&
                  suggestion.days_since_last_cooked !== null ? (
                    <Badge
                      label={
                        suggestion.days_since_last_cooked === 0
                          ? "Cocinada hoy"
                          : `Cocinada hace ${suggestion.days_since_last_cooked} d`
                      }
                      variant="neutral"
                    />
                  ) : null}
                </View>

                {/* Macros y porciones */}
                <View
                  style={[
                    styles.macrosBar,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typeScale.caption,
                      styles.monoText,
                      { color: colors.text },
                    ]}
                  >
                    {formatQuantity(recipe.estimated_kcal)} kcal
                  </Text>
                  <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                    ·
                  </Text>
                  <Text
                    style={[
                      typeScale.caption,
                      styles.monoText,
                      { color: colors.text },
                    ]}
                  >
                    {formatQuantity(recipe.estimated_protein_g)} g proteína
                  </Text>
                  <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                    ·
                  </Text>
                  <Text
                    style={[
                      typeScale.caption,
                      styles.monoText,
                      { color: colors.textMuted },
                    ]}
                  >
                    {formatQuantity(recipe.servings)}{" "}
                    {recipe.servings === 1 ? "porción" : "porciones"}
                  </Text>
                </View>

                {/* Ingredientes disponibles vs faltantes */}
                <View style={styles.ingredientsBlock}>
                  {suggestion.available_ingredients.length > 0 ? (
                    <Text
                      style={[typeScale.caption, { color: colors.success }]}
                    >
                      Tienes:{" "}
                      {suggestion.available_ingredients
                        .map(
                          (ing) =>
                            `${ing.name} (${formatQuantity(ing.quantity)} ${ing.unit})`
                        )
                        .join(", ")}
                    </Text>
                  ) : null}

                  {suggestion.missing_ingredients.length > 0 ? (
                    <Text
                      style={[typeScale.caption, { color: colors.accentText }]}
                    >
                      Faltan:{" "}
                      {suggestion.missing_ingredients
                        .map(
                          (ing) =>
                            `${ing.name} (${formatQuantity(ing.missing_quantity)} ${ing.unit})`
                        )
                        .join(", ")}
                    </Text>
                  ) : null}
                </View>

                {/* Pasos numerados expandibles */}
                <Pressable
                  onPress={() => toggleExpandSteps(recipe.id)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    stepsExpanded
                      ? `Ocultar pasos de ${recipe.name}`
                      : `Ver pasos de preparación de ${recipe.name}`
                  }
                  style={[
                    styles.stepsToggle,
                    {
                      borderTopColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[typeScale.label, { color: colors.primary }]}>
                    {stepsExpanded
                      ? "Ocultar pasos"
                      : `Ver pasos (${recipe.steps.length})`}
                  </Text>
                  <Feather
                    name={stepsExpanded ? "chevron-up" : "chevron-down"}
                    size={16}
                    color={colors.primary}
                  />
                </Pressable>

                {stepsExpanded ? (
                  <View style={styles.stepsList}>
                    {recipe.steps.map((step, index) => (
                      <View key={`${recipe.id}-step-${index}`} style={styles.stepItem}>
                        <Text
                          style={[
                            typeScale.caption,
                            styles.monoText,
                            { color: colors.primary, minWidth: 20 },
                          ]}
                        >
                          {index + 1}.
                        </Text>
                        <Text
                          style={[
                            typeScale.body,
                            { color: colors.text, flex: 1 },
                          ]}
                        >
                          {step}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {/* Acciones de receta */}
                <View style={styles.cardActions}>
                  <Pressable
                    onPress={() => handleMarkCooked(recipe)}
                    accessibilityRole="button"
                    accessibilityLabel={`Marcar ${recipe.name} como cocinada hoy`}
                    style={[
                      styles.actionPrimary,
                      {
                        backgroundColor: colors.primarySoft,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Feather name="check" size={16} color={colors.primary} />
                    <Text style={[typeScale.label, { color: colors.primary }]}>
                      Marcar como cocinada
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => openPlanModal(recipe.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Planificar ${recipe.name} en el plan de comidas`}
                    style={[
                      styles.actionSecondary,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Feather name="calendar" size={16} color={colors.text} />
                    <Text style={[typeScale.label, { color: colors.text }]}>
                      Planificar
                    </Text>
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </View>
      )}

      <RecipeFormModal
        visible={formModalOpen}
        editingRecipe={editingRecipe}
        onClose={() => setFormModalOpen(false)}
        onCreate={(input) => {
          const result = addRecipe(input);
          if (result.ok) {
            setFeedback(`Se guardó la receta «${result.data.name}».`);
          }
          return result;
        }}
        onUpdate={(id, patch) => {
          const result = updateRecipe(id, patch);
          if (result.ok) {
            setFeedback(`Se actualizó la receta «${result.data.name}».`);
          }
          return result;
        }}
      />

      <PlanRecipeModal
        visible={planModalOpen}
        recipes={activeRecipes}
        initialRecipeId={planRecipeId}
        defaultDateISO={todayDateISO}
        onClose={() => setPlanModalOpen(false)}
        onAddPlan={(input) => {
          const result = addMealPlanEntry(input);
          if (result.ok) {
            setFeedback(
              `Receta añadida al plan (${result.data.planned_date}). Revisa tu lista en Compras.`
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
  heroCard: {
    gap: spacing.md,
  },
  heroHeaderText: {
    flex: 1,
    gap: spacing.xs,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  filterGroup: {
    gap: spacing.xs,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  filterChip: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyFilterCard: {
    gap: spacing.sm,
    alignItems: "flex-start",
  },
  resetFiltersButton: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.xs,
  },
  listSection: {
    gap: spacing.md,
  },
  recipeCard: {
    gap: spacing.md,
  },
  recipeTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  recipeTitleBlock: {
    flex: 1,
    gap: spacing.xs,
  },
  recipeIconActions: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  iconButton: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    borderRadius: radii.control,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  macrosBar: {
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.sm,
  },
  monoText: {
    fontFamily: typeScale.metric.fontFamily,
  },
  ingredientsBlock: {
    gap: spacing.xs,
  },
  stepsToggle: {
    borderTopWidth: 1,
    paddingTop: spacing.sm,
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepsList: {
    gap: spacing.sm,
  },
  stepItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.xs,
  },
  cardActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  actionPrimary: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: spacing.md,
    borderRadius: radii.control,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  actionSecondary: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: spacing.md,
    borderRadius: radii.control,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
});
