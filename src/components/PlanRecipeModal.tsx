import React, { useState } from "react";
import { Feather } from "@expo/vector-icons";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  MEAL_TYPES,
  type MealPlanEntry,
  type MealType,
  type Recipe,
} from "@/domain/types";
import type { ActionResult, AddMealPlanEntryInput } from "@/state/storeCore";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing, TOUCH_TARGET_MIN, typeScale } from "@/theme/tokens";
import { MEAL_TYPE_LABELS, parseDecimalInput } from "@/utils/formatters";

interface PlanRecipeModalProps {
  visible: boolean;
  recipes: readonly Recipe[];
  initialRecipeId?: string | null;
  defaultDateISO: string;
  onClose: () => void;
  onAddPlan: (input: AddMealPlanEntryInput) => ActionResult<MealPlanEntry>;
}

export function PlanRecipeModal(props: PlanRecipeModalProps) {
  if (!props.visible) {
    return null;
  }
  return (
    <PlanRecipeModalContent
      key={`${props.initialRecipeId ?? "first"}-${props.defaultDateISO}`}
      {...props}
    />
  );
}

function PlanRecipeModalContent({
  visible,
  recipes,
  initialRecipeId,
  defaultDateISO,
  onClose,
  onAddPlan,
}: PlanRecipeModalProps) {
  const { colors } = useTheme();
  const initialRecipe =
    recipes.find((item) => item.id === initialRecipeId) ?? recipes[0];
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(
    initialRecipe?.id ?? ""
  );
  const [plannedDate, setPlannedDate] = useState(defaultDateISO);
  const [mealSlot, setMealSlot] = useState<MealType>("lunch");
  const [servingsText, setServingsText] = useState(
    initialRecipe ? String(initialRecipe.servings) : "1"
  );
  const [error, setError] = useState<string | null>(null);

  const handleSelectRecipe = (recipe: Recipe) => {
    setSelectedRecipeId(recipe.id);
    setServingsText(String(recipe.servings));
  };

  const handleSubmit = () => {
    if (!selectedRecipeId) {
      setError("Selecciona una receta para planificar.");
      return;
    }

    const servings = parseDecimalInput(servingsText);
    if (servings === null || servings <= 0) {
      setError("Indica un número válido de porciones (> 0).");
      return;
    }

    const result = onAddPlan({
      planned_date: plannedDate.trim(),
      meal_slot: mealSlot,
      recipe_id: selectedRecipeId,
      servings,
    });

    if (!result.ok) {
      setError(result.error);
      return;
    }

    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.dialog,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.dialogHeader}>
            <View style={styles.dialogHeaderText}>
              <Text style={[typeScale.title, { color: colors.text }]}>
                Planificar comida
              </Text>
              <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                Las recetas planificadas alimentan automáticamente tu lista de compras.
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Cerrar planificador de comida"
              style={[
                styles.closeButton,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                },
              ]}
            >
              <Feather name="x" size={18} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.dialogScroll}
            contentContainerStyle={styles.dialogBody}
            keyboardShouldPersistTaps="handled"
          >
            {error ? (
              <Text
                accessibilityRole="alert"
                style={[typeScale.caption, { color: colors.danger }]}
              >
                {error}
              </Text>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={[typeScale.label, { color: colors.text }]}>
                Receta
              </Text>
              {recipes.length === 0 ? (
                <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                  Primero crea al menos una receta en la pestaña Recetas.
                </Text>
              ) : (
                <View style={styles.recipeList}>
                  {recipes.map((recipe) => {
                    const selected = recipe.id === selectedRecipeId;
                    return (
                      <Pressable
                        key={recipe.id}
                        onPress={() => handleSelectRecipe(recipe)}
                        accessibilityRole="button"
                        accessibilityLabel={`Seleccionar receta ${recipe.name}`}
                        accessibilityState={{ selected }}
                        style={[
                          styles.recipeOption,
                          {
                            backgroundColor: selected
                              ? colors.primarySoft
                              : colors.surfaceMuted,
                            borderColor: selected ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typeScale.label,
                            {
                              color: selected ? colors.primary : colors.text,
                            },
                          ]}
                        >
                          {recipe.name}
                        </Text>
                        <Text
                          style={[
                            typeScale.caption,
                            { color: colors.textMuted },
                          ]}
                        >
                          {recipe.prep_minutes} min · {recipe.servings} porc.
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            <View style={styles.rowFields}>
              <View style={styles.halfField}>
                <Text style={[typeScale.label, { color: colors.text }]}>
                  Fecha (AAAA-MM-DD)
                </Text>
                <TextInput
                  value={plannedDate}
                  onChangeText={setPlannedDate}
                  placeholder="2026-12-28"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Fecha planificada en formato AAAA-MM-DD"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[
                    styles.input,
                    styles.monoInput,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
              </View>

              <View style={styles.halfField}>
                <Text style={[typeScale.label, { color: colors.text }]}>
                  Porciones
                </Text>
                <TextInput
                  value={servingsText}
                  onChangeText={setServingsText}
                  keyboardType="decimal-pad"
                  placeholder="1"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Porciones planificadas"
                  style={[
                    styles.input,
                    styles.monoInput,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[typeScale.label, { color: colors.text }]}>
                Momento del día
              </Text>
              <View style={styles.chipRow}>
                {MEAL_TYPES.map((slot) => {
                  const selected = mealSlot === slot;
                  return (
                    <Pressable
                      key={slot}
                      onPress={() => setMealSlot(slot)}
                      accessibilityRole="button"
                      accessibilityLabel={`Momento ${MEAL_TYPE_LABELS[slot]}`}
                      accessibilityState={{ selected }}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected
                            ? colors.primarySoft
                            : colors.surfaceMuted,
                          borderColor: selected ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typeScale.label,
                          {
                            color: selected ? colors.primary : colors.textMuted,
                          },
                        ]}
                      >
                        {MEAL_TYPE_LABELS[slot]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.footerActions}>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Cancelar"
                style={[
                  styles.secondaryButton,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[typeScale.label, { color: colors.text }]}>
                  Cancelar
                </Text>
              </Pressable>

              <Pressable
                onPress={handleSubmit}
                disabled={recipes.length === 0}
                accessibilityRole="button"
                accessibilityLabel="Añadir receta al plan de comidas"
                style={[
                  styles.primaryButton,
                  {
                    backgroundColor: colors.primary,
                    opacity: recipes.length === 0 ? 0.5 : 1,
                  },
                ]}
              >
                <Text style={[typeScale.label, { color: colors.primaryText }]}>
                  Añadir al plan
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(20, 25, 22, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  dialog: {
    width: "100%",
    maxWidth: 520,
    maxHeight: "90%",
    borderWidth: 1,
    borderRadius: radii.card,
    overflow: "hidden",
  },
  dialogHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  dialogHeaderText: {
    flex: 1,
    gap: spacing.xs,
  },
  closeButton: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  dialogScroll: {
    flexGrow: 0,
  },
  dialogBody: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  fieldGroup: {
    gap: spacing.xs,
  },
  recipeList: {
    gap: spacing.xs,
  },
  recipeOption: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  rowFields: {
    flexDirection: "row",
    gap: spacing.md,
  },
  halfField: {
    flex: 1,
    gap: spacing.xs,
  },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...typeScale.body,
  },
  monoInput: {
    fontFamily: typeScale.metric.fontFamily,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  chip: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  footerActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  secondaryButton: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.control,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButton: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.control,
    alignItems: "center",
    justifyContent: "center",
  },
});
