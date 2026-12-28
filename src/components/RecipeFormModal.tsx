import React, { useMemo, useState } from "react";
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
import { searchFoodCatalog } from "@/domain/foodCatalog";
import type { PatchRecipeInput } from "@/domain/schemas";
import {
  RECIPE_DIFFICULTIES,
  type Recipe,
  type RecipeDifficulty,
  type RecipeIngredient,
} from "@/domain/types";
import type { ActionResult, AddRecipeInput } from "@/state/storeCore";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing, TOUCH_TARGET_MIN, typeScale } from "@/theme/tokens";
import { parseDecimalInput, RECIPE_DIFFICULTY_LABELS } from "@/utils/formatters";

interface IngredientDraft {
  name: string;
  quantityText: string;
  unit: string;
}

interface RecipeFormModalProps {
  visible: boolean;
  editingRecipe: Recipe | null;
  onClose: () => void;
  onCreate: (input: AddRecipeInput) => ActionResult<Recipe>;
  onUpdate: (id: string, patch: PatchRecipeInput) => ActionResult<Recipe>;
}

function createEmptyIngredient(): IngredientDraft {
  return { name: "", quantityText: "", unit: "g" };
}

export function RecipeFormModal(props: RecipeFormModalProps) {
  if (!props.visible) {
    return null;
  }
  return (
    <RecipeFormModalContent
      key={props.editingRecipe?.id ?? "new"}
      {...props}
    />
  );
}

function RecipeFormModalContent({
  visible,
  editingRecipe,
  onClose,
  onCreate,
  onUpdate,
}: RecipeFormModalProps) {
  const { colors } = useTheme();
  const [name, setName] = useState(editingRecipe?.name ?? "");
  const [description, setDescription] = useState(editingRecipe?.description ?? "");
  const [servingsText, setServingsText] = useState(
    editingRecipe ? String(editingRecipe.servings) : "2"
  );
  const [prepMinutesText, setPrepMinutesText] = useState(
    editingRecipe ? String(editingRecipe.prep_minutes) : "20"
  );
  const [difficulty, setDifficulty] = useState<RecipeDifficulty>(
    editingRecipe?.difficulty ?? "quick"
  );
  const [mealPrepFriendly, setMealPrepFriendly] = useState(
    editingRecipe?.meal_prep_friendly ?? false
  );
  const [kcalText, setKcalText] = useState(
    editingRecipe ? String(editingRecipe.estimated_kcal) : ""
  );
  const [proteinText, setProteinText] = useState(
    editingRecipe ? String(editingRecipe.estimated_protein_g) : ""
  );
  const [ingredients, setIngredients] = useState<IngredientDraft[]>(() =>
    editingRecipe && editingRecipe.ingredients.length > 0
      ? editingRecipe.ingredients.map((ing) => ({
          name: ing.name,
          quantityText: String(ing.quantity),
          unit: ing.unit,
        }))
      : [createEmptyIngredient()]
  );
  const [steps, setSteps] = useState<string[]>(() =>
    editingRecipe && editingRecipe.steps.length > 0
      ? [...editingRecipe.steps]
      : [""]
  );
  const [error, setError] = useState<string | null>(null);

  const nameSuggestions = useMemo(() => {
    if (name.trim().length < 2) {
      return [];
    }
    return searchFoodCatalog(name, 4);
  }, [name]);

  const updateIngredient = (
    index: number,
    field: keyof IngredientDraft,
    value: string
  ) => {
    setIngredients((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const addIngredientRow = () => {
    setIngredients((prev) => [...prev, createEmptyIngredient()]);
  };

  const removeIngredientRow = (index: number) => {
    setIngredients((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)
    );
  };

  const updateStep = (index: number, value: string) => {
    setSteps((prev) => prev.map((step, idx) => (idx === index ? value : step)));
  };

  const addStepRow = () => {
    setSteps((prev) => [...prev, ""]);
  };

  const removeStepRow = (index: number) => {
    setSteps((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index)
    );
  };

  const handleSubmit = () => {
    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      setError("Escribe el nombre de la receta.");
      return;
    }

    const servings = parseDecimalInput(servingsText);
    if (servings === null || servings <= 0) {
      setError("Las porciones deben ser un número mayor que 0.");
      return;
    }

    const prepMinutesRaw = parseDecimalInput(prepMinutesText);
    if (prepMinutesRaw === null || prepMinutesRaw < 1) {
      setError("El tiempo de preparación debe ser al menos 1 minuto.");
      return;
    }
    const prepMinutes = Math.round(prepMinutesRaw);

    const estimatedKcal = parseDecimalInput(kcalText);
    if (estimatedKcal === null || estimatedKcal < 0) {
      setError("Ingresa calorías estimadas válidas (0 o mayor).");
      return;
    }

    const estimatedProtein = parseDecimalInput(proteinText);
    if (estimatedProtein === null || estimatedProtein < 0) {
      setError("Ingresa proteína estimada válida en gramos (0 o mayor).");
      return;
    }

    const parsedIngredients: RecipeIngredient[] = [];
    for (let i = 0; i < ingredients.length; i += 1) {
      const draft = ingredients[i];
      if (!draft) continue;
      const ingName = draft.name.trim();
      const ingUnit = draft.unit.trim();
      const ingQty = parseDecimalInput(draft.quantityText);
      const isRowEmpty =
        ingName.length === 0 && draft.quantityText.trim().length === 0;
      if (isRowEmpty) {
        continue;
      }
      if (ingName.length === 0 || ingUnit.length === 0 || ingQty === null || ingQty <= 0) {
        setError(
          `Revisa el ingrediente #${i + 1}: indica nombre, cantidad (> 0) y unidad.`
        );
        return;
      }
      parsedIngredients.push({
        name: ingName,
        quantity: ingQty,
        unit: ingUnit,
      });
    }

    if (parsedIngredients.length === 0) {
      setError("Añade al menos un ingrediente completo.");
      return;
    }

    const cleanedSteps = steps
      .map((step) => step.trim())
      .filter((step) => step.length > 0);
    if (cleanedSteps.length === 0) {
      setError("Añade al menos un paso de preparación.");
      return;
    }

    if (editingRecipe) {
      const result = onUpdate(editingRecipe.id, {
        name: trimmedName,
        description: description.trim(),
        servings,
        prep_minutes: prepMinutes,
        difficulty,
        meal_prep_friendly: mealPrepFriendly,
        ingredients: parsedIngredients,
        steps: cleanedSteps,
        estimated_kcal: estimatedKcal,
        estimated_protein_g: estimatedProtein,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onClose();
      return;
    }

    const result = onCreate({
      name: trimmedName,
      description: description.trim(),
      servings,
      prep_minutes: prepMinutes,
      difficulty,
      meal_prep_friendly: mealPrepFriendly,
      ingredients: parsedIngredients,
      steps: cleanedSteps,
      estimated_kcal: estimatedKcal,
      estimated_protein_g: estimatedProtein,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onClose();
  };

  const title = editingRecipe ? "Editar receta" : "Nueva receta";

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
                {title}
              </Text>
              <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                Ingredientes, pasos claros para cocinar y macros estimados por porción.
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={`Cerrar ${title.toLowerCase()}`}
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
                Nombre de la receta
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Ej. Arroz salteado con pollo y huevo"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Nombre de la receta"
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
              {nameSuggestions.length > 0 ? (
                <View style={styles.chipRow}>
                  {nameSuggestions.map((item) => (
                    <Pressable
                      key={item.id}
                      onPress={() => {
                        setName(item.name);
                        if (kcalText.trim().length === 0) {
                          setKcalText(String(item.kcal));
                        }
                        if (proteinText.trim().length === 0) {
                          setProteinText(String(item.protein_g));
                        }
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Usar sugerencia ${item.name}`}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Text style={[typeScale.caption, { color: colors.text }]}>
                        {item.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[typeScale.label, { color: colors.text }]}>
                Descripción breve (opcional)
              </Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Nota práctica o punto de cocción"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Descripción de la receta"
                multiline
                style={[
                  styles.input,
                  styles.multilineInput,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            <View style={styles.rowFields}>
              <View style={styles.halfField}>
                <Text style={[typeScale.label, { color: colors.text }]}>
                  Porciones
                </Text>
                <TextInput
                  value={servingsText}
                  onChangeText={setServingsText}
                  keyboardType="decimal-pad"
                  placeholder="2"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Número de porciones"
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
                  Tiempo (min)
                </Text>
                <TextInput
                  value={prepMinutesText}
                  onChangeText={setPrepMinutesText}
                  keyboardType="number-pad"
                  placeholder="20"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Tiempo de preparación en minutos"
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
                Dificultad
              </Text>
              <View style={styles.chipRow}>
                {RECIPE_DIFFICULTIES.map((diff) => {
                  const selected = difficulty === diff;
                  return (
                    <Pressable
                      key={diff}
                      onPress={() => setDifficulty(diff)}
                      accessibilityRole="button"
                      accessibilityLabel={`Dificultad ${RECIPE_DIFFICULTY_LABELS[diff]}`}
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
                        {RECIPE_DIFFICULTY_LABELS[diff]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Pressable
              onPress={() => setMealPrepFriendly((prev) => !prev)}
              accessibilityRole="checkbox"
              accessibilityLabel="Apta para meal prep"
              accessibilityState={{ checked: mealPrepFriendly }}
              style={[
                styles.toggleRow,
                {
                  backgroundColor: mealPrepFriendly
                    ? colors.primarySoft
                    : colors.surfaceMuted,
                  borderColor: mealPrepFriendly ? colors.primary : colors.border,
                },
              ]}
            >
              <Feather
                name={mealPrepFriendly ? "check-square" : "square"}
                size={18}
                color={mealPrepFriendly ? colors.primary : colors.textMuted}
              />
              <Text style={[typeScale.label, { color: colors.text }]}>
                Apta para meal prep (se conserva bien en porciones)
              </Text>
            </Pressable>

            <View style={styles.rowFields}>
              <View style={styles.halfField}>
                <Text style={[typeScale.label, { color: colors.text }]}>
                  Calorías est. (kcal)
                </Text>
                <TextInput
                  value={kcalText}
                  onChangeText={setKcalText}
                  keyboardType="decimal-pad"
                  placeholder="620"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Calorías estimadas en kilocalorías"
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
                  Proteína est. (g)
                </Text>
                <TextInput
                  value={proteinText}
                  onChangeText={setProteinText}
                  keyboardType="decimal-pad"
                  placeholder="42"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Proteína estimada en gramos"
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

            {/* Ingredientes dinámicos */}
            <View style={styles.dynamicSection}>
              <View style={styles.rowBetween}>
                <Text style={[typeScale.section, { color: colors.text }]}>
                  Ingredientes ({ingredients.length})
                </Text>
                <Pressable
                  onPress={addIngredientRow}
                  accessibilityRole="button"
                  accessibilityLabel="Añadir fila de ingrediente"
                  style={[
                    styles.inlineAddButton,
                    {
                      backgroundColor: colors.primarySoft,
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  <Feather name="plus" size={14} color={colors.primary} />
                  <Text style={[typeScale.caption, { color: colors.primary, fontWeight: "600" }]}>
                    Añadir
                  </Text>
                </Pressable>
              </View>

              {ingredients.map((ing, index) => (
                <View key={`ing-${index}`} style={styles.ingredientRow}>
                  <TextInput
                    value={ing.name}
                    onChangeText={(val) => updateIngredient(index, "name", val)}
                    placeholder="Ingrediente"
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel={`Nombre del ingrediente ${index + 1}`}
                    style={[
                      styles.input,
                      styles.ingredientNameInput,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                  />
                  <TextInput
                    value={ing.quantityText}
                    onChangeText={(val) =>
                      updateIngredient(index, "quantityText", val)
                    }
                    keyboardType="decimal-pad"
                    placeholder="Cant."
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel={`Cantidad del ingrediente ${index + 1}`}
                    style={[
                      styles.input,
                      styles.monoInput,
                      styles.ingredientQtyInput,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                  />
                  <TextInput
                    value={ing.unit}
                    onChangeText={(val) => updateIngredient(index, "unit", val)}
                    placeholder="Unidad"
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel={`Unidad del ingrediente ${index + 1}`}
                    style={[
                      styles.input,
                      styles.ingredientUnitInput,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                  />
                  {ingredients.length > 1 ? (
                    <Pressable
                      onPress={() => removeIngredientRow(index)}
                      accessibilityRole="button"
                      accessibilityLabel={`Quitar ingrediente ${index + 1}`}
                      style={[
                        styles.removeRowButton,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Feather name="minus" size={16} color={colors.danger} />
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </View>

            {/* Pasos numerados */}
            <View style={styles.dynamicSection}>
              <View style={styles.rowBetween}>
                <Text style={[typeScale.section, { color: colors.text }]}>
                  Pasos de preparación ({steps.length})
                </Text>
                <Pressable
                  onPress={addStepRow}
                  accessibilityRole="button"
                  accessibilityLabel="Añadir paso de preparación"
                  style={[
                    styles.inlineAddButton,
                    {
                      backgroundColor: colors.primarySoft,
                      borderColor: colors.primary,
                    },
                  ]}
                >
                  <Feather name="plus" size={14} color={colors.primary} />
                  <Text style={[typeScale.caption, { color: colors.primary, fontWeight: "600" }]}>
                    Añadir paso
                  </Text>
                </Pressable>
              </View>

              {steps.map((step, index) => (
                <View key={`step-${index}`} style={styles.stepRow}>
                  <View
                    style={[
                      styles.stepNumberBadge,
                      {
                        backgroundColor: colors.primarySoft,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typeScale.caption,
                        styles.monoInput,
                        { color: colors.primary },
                      ]}
                    >
                      {index + 1}
                    </Text>
                  </View>
                  <TextInput
                    value={step}
                    onChangeText={(val) => updateStep(index, val)}
                    placeholder={`Paso ${index + 1}: describe la acción clara`}
                    placeholderTextColor={colors.textMuted}
                    accessibilityLabel={`Paso de preparación número ${index + 1}`}
                    multiline
                    style={[
                      styles.input,
                      styles.stepInput,
                      {
                        backgroundColor: colors.surfaceMuted,
                        borderColor: colors.border,
                        color: colors.text,
                      },
                    ]}
                  />
                  {steps.length > 1 ? (
                    <Pressable
                      onPress={() => removeStepRow(index)}
                      accessibilityRole="button"
                      accessibilityLabel={`Quitar paso ${index + 1}`}
                      style={[
                        styles.removeRowButton,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Feather name="minus" size={16} color={colors.danger} />
                    </Pressable>
                  ) : null}
                </View>
              ))}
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
                accessibilityRole="button"
                accessibilityLabel={
                  editingRecipe ? "Guardar cambios de receta" : "Guardar nueva receta"
                }
                style={[
                  styles.primaryButton,
                  { backgroundColor: colors.primary },
                ]}
              >
                <Text style={[typeScale.label, { color: colors.primaryText }]}>
                  {editingRecipe ? "Guardar cambios" : "Guardar receta"}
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
    maxWidth: 640,
    maxHeight: "92%",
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
  multilineInput: {
    minHeight: 68,
    textAlignVertical: "top",
  },
  monoInput: {
    fontFamily: typeScale.metric.fontFamily,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  chip: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleRow: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  dynamicSection: {
    gap: spacing.sm,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  inlineAddButton: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  ingredientNameInput: {
    flex: 2,
  },
  ingredientQtyInput: {
    width: 76,
  },
  ingredientUnitInput: {
    width: 80,
  },
  removeRowButton: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    borderRadius: radii.control,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.xs,
  },
  stepNumberBadge: {
    width: 30,
    height: TOUCH_TARGET_MIN,
    borderRadius: radii.control,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stepInput: {
    flex: 1,
    minHeight: TOUCH_TARGET_MIN,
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
