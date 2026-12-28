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
import {
  FOOD_CATALOG_NOTICE,
  searchFoodCatalog,
  type FoodCatalogItem,
} from "@/domain/foodCatalog";
import { MEAL_TYPES, type MealLog, type MealType } from "@/domain/types";
import type {
  ActionResult,
  AddMealLogInput,
  FrequentMealSuggestion,
} from "@/state/storeCore";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing, TOUCH_TARGET_MIN, typeScale } from "@/theme/tokens";
import {
  BOWEL_SCALE_OPTIONS,
  MEAL_TYPE_LABELS,
  parseDecimalInput,
} from "@/utils/formatters";

interface ModalFrameProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

function ModalFrame({
  visible,
  title,
  subtitle,
  onClose,
  children,
}: ModalFrameProps) {
  const { colors } = useTheme();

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
              {subtitle ? (
                <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                  {subtitle}
                </Text>
              ) : null}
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
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

interface MealQuickModalProps {
  visible: boolean;
  frequentMeals: FrequentMealSuggestion[];
  onClose: () => void;
  onDuplicateMeal: (mealId: string) => ActionResult<MealLog>;
  onAddMeal: (input: AddMealLogInput) => ActionResult<MealLog>;
}

export function MealQuickModal({
  visible,
  frequentMeals,
  onClose,
  onDuplicateMeal,
  onAddMeal,
}: MealQuickModalProps) {
  const { colors } = useTheme();
  const [name, setName] = useState("");
  const [mealType, setMealType] = useState<MealType>("lunch");
  const [kcalText, setKcalText] = useState("");
  const [proteinText, setProteinText] = useState("");
  const [carbsText, setCarbsText] = useState("");
  const [fatText, setFatText] = useState("");
  const [isFrequent, setIsFrequent] = useState(true);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogHint, setCatalogHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const catalogMatches = useMemo(
    () => searchFoodCatalog(catalogQuery, 6),
    [catalogQuery]
  );

  const resetAndClose = () => {
    setError(null);
    setCatalogHint(null);
    onClose();
  };

  const handleSelectCatalogFood = (item: FoodCatalogItem) => {
    setName(item.name);
    setMealType(item.defaultMealType);
    setKcalText(String(item.kcal));
    setProteinText(String(item.protein_g));
    setCarbsText(String(item.carbs_g));
    setFatText(String(item.fat_g));
    setError(null);
    setCatalogHint(
      `Cargado: ${item.name} (${item.servingLabel}). Puedes editar los valores antes de guardar.`
    );
  };

  const handleDuplicate = (mealId: string) => {
    const result = onDuplicateMeal(mealId);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    resetAndClose();
  };

  const handleSubmit = () => {
    const kcal = parseDecimalInput(kcalText);
    const protein = parseDecimalInput(proteinText);
    const carbs = carbsText.trim().length > 0 ? parseDecimalInput(carbsText) : 0;
    const fat = fatText.trim().length > 0 ? parseDecimalInput(fatText) : 0;

    if (kcal === null) {
      setError("Ingresa un valor numérico válido para las calorías (kcal).");
      return;
    }
    if (protein === null) {
      setError("Ingresa un valor numérico válido para la proteína (g).");
      return;
    }
    if (carbs === null) {
      setError("Los carbohidratos deben ser un número válido o quedar vacíos.");
      return;
    }
    if (fat === null) {
      setError("Las grasas deben ser un número válido o quedar vacías.");
      return;
    }

    const result = onAddMeal({
      name,
      meal_type: mealType,
      kcal,
      protein_g: protein,
      carbs_g: carbs,
      fat_g: fat,
      is_frequent: isFrequent,
    });

    if (!result.ok) {
      setError(result.error);
      return;
    }

    setName("");
    setKcalText("");
    setProteinText("");
    setCarbsText("");
    setFatText("");
    setCatalogQuery("");
    setCatalogHint(null);
    setError(null);
    onClose();
  };

  return (
    <ModalFrame
      visible={visible}
      title="Registrar o repetir comida"
      subtitle="Repite una comida frecuente en 1 toque o añade una nueva."
      onClose={resetAndClose}
    >
      {frequentMeals.length > 0 ? (
        <View style={styles.block}>
          <Text style={[typeScale.label, { color: colors.textMuted }]}>
            Comidas frecuentes y recientes
          </Text>
          <View style={styles.listGap}>
            {frequentMeals.map(({ meal, occurrences }) => (
              <Pressable
                key={meal.id}
                onPress={() => handleDuplicate(meal.id)}
                accessibilityRole="button"
                accessibilityLabel={`Repetir ${meal.name}, ${meal.kcal} kilocalorías y ${meal.protein_g} gramos de proteína`}
                style={[
                  styles.repeatRow,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.repeatInfo}>
                  <Text style={[typeScale.body, { color: colors.text, fontWeight: "600" }]}>
                    {meal.name}
                  </Text>
                  <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                    {MEAL_TYPE_LABELS[meal.meal_type]} · {meal.kcal} kcal · {meal.protein_g} g prot
                    {occurrences > 1 ? ` · ${occurrences}×` : ""}
                  </Text>
                </View>
                <View style={[styles.repeatAction, { backgroundColor: colors.primarySoft }]}>
                  <Feather name="repeat" size={14} color={colors.primary} />
                  <Text style={[typeScale.caption, { color: colors.primary, fontWeight: "600" }]}>
                    Repetir
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.block}>
        <Text style={[typeScale.section, { color: colors.text }]}>
          Catálogo rápido local
        </Text>
        <TextInput
          value={catalogQuery}
          onChangeText={setCatalogQuery}
          placeholder="Buscar alimento (ej. pollo, arroz, huevo, platano)"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Buscar alimento en catálogo rápido local"
          style={[
            styles.input,
            typeScale.body,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
        />

        {catalogMatches.length === 0 ? (
          <Text style={[typeScale.caption, { color: colors.textMuted }]}>
            No hay coincidencias en el catálogo local. Puedes escribir tu comida manualmente abajo.
          </Text>
        ) : (
          <View style={styles.listGap}>
            {catalogMatches.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => handleSelectCatalogFood(item)}
                accessibilityRole="button"
                accessibilityLabel={`Autocompletar con ${item.name}, ${item.servingLabel}, ${item.kcal} kilocalorías y ${item.protein_g} gramos de proteína`}
                style={[
                  styles.repeatRow,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View style={styles.repeatInfo}>
                  <Text
                    style={[
                      typeScale.body,
                      { color: colors.text, fontWeight: "600" },
                    ]}
                  >
                    {item.name}
                  </Text>
                  <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                    {item.servingLabel} · {item.kcal} kcal · {item.protein_g} g prot
                  </Text>
                </View>
                <View
                  style={[
                    styles.repeatAction,
                    { backgroundColor: colors.primarySoft },
                  ]}
                >
                  <Feather name="plus" size={14} color={colors.primary} />
                  <Text
                    style={[
                      typeScale.caption,
                      { color: colors.primary, fontWeight: "600" },
                    ]}
                  >
                    Usar
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {catalogHint ? (
          <Text
            accessibilityLiveRegion="polite"
            style={[typeScale.caption, { color: colors.primary }]}
          >
            {catalogHint}
          </Text>
        ) : null}

        <Text style={[typeScale.caption, { color: colors.textMuted }]}>
          {FOOD_CATALOG_NOTICE}
        </Text>
      </View>

      <View style={styles.block}>
        <Text style={[typeScale.section, { color: colors.text }]}>
          Nueva comida
        </Text>

        <View style={styles.field}>
          <Text style={[typeScale.label, { color: colors.text }]}>Nombre</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Ej. Arroz con pollo y aguacate"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Nombre de la comida"
            style={[
              styles.input,
              typeScale.body,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
          />
        </View>

        <View style={styles.field}>
          <Text style={[typeScale.label, { color: colors.text }]}>Momento</Text>
          <View style={styles.chipRow}>
            {MEAL_TYPES.map((type) => {
              const selected = mealType === type;
              return (
                <Pressable
                  key={type}
                  onPress={() => setMealType(type)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Momento de comida: ${MEAL_TYPE_LABELS[type]}`}
                  style={[
                    styles.choiceChip,
                    {
                      backgroundColor: selected ? colors.primarySoft : colors.surfaceMuted,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typeScale.label,
                      { color: selected ? colors.primary : colors.text },
                    ]}
                  >
                    {MEAL_TYPE_LABELS[type]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.twoCol}>
          <View style={[styles.field, styles.halfCol]}>
            <Text style={[typeScale.label, { color: colors.text }]}>Calorías (kcal)</Text>
            <TextInput
              value={kcalText}
              onChangeText={setKcalText}
              keyboardType="decimal-pad"
              placeholder="650"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Calorías en kilocalorías"
              style={[
                styles.input,
                typeScale.body,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />
          </View>
          <View style={[styles.field, styles.halfCol]}>
            <Text style={[typeScale.label, { color: colors.text }]}>Proteína (g)</Text>
            <TextInput
              value={proteinText}
              onChangeText={setProteinText}
              keyboardType="decimal-pad"
              placeholder="42"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Proteína en gramos"
              style={[
                styles.input,
                typeScale.body,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />
          </View>
        </View>

        <View style={styles.twoCol}>
          <View style={[styles.field, styles.halfCol]}>
            <Text style={[typeScale.label, { color: colors.textMuted }]}>
              Carbohidratos (g, opcional)
            </Text>
            <TextInput
              value={carbsText}
              onChangeText={setCarbsText}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Carbohidratos en gramos, opcional"
              style={[
                styles.input,
                typeScale.body,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />
          </View>
          <View style={[styles.field, styles.halfCol]}>
            <Text style={[typeScale.label, { color: colors.textMuted }]}>
              Grasas (g, opcional)
            </Text>
            <TextInput
              value={fatText}
              onChangeText={setFatText}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Grasas en gramos, opcional"
              style={[
                styles.input,
                typeScale.body,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                  color: colors.text,
                },
              ]}
            />
          </View>
        </View>

        <Pressable
          onPress={() => setIsFrequent((prev) => !prev)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isFrequent }}
          accessibilityLabel="Guardar como comida frecuente para repetir en un toque"
          style={[
            styles.toggleRow,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: isFrequent ? colors.primary : colors.border,
            },
          ]}
        >
          <Feather
            name={isFrequent ? "check-square" : "square"}
            size={18}
            color={isFrequent ? colors.primary : colors.textMuted}
          />
          <Text style={[typeScale.body, { color: colors.text, flex: 1 }]}>
            Marcar como comida frecuente
          </Text>
        </Pressable>

        {error ? (
          <Text
            accessibilityRole="alert"
            style={[typeScale.caption, { color: colors.danger }]}
          >
            {error}
          </Text>
        ) : null}

        <Pressable
          onPress={handleSubmit}
          accessibilityRole="button"
          accessibilityLabel="Guardar registro de comida"
          style={[styles.primaryButton, { backgroundColor: colors.primary }]}
        >
          <Text style={[typeScale.label, { color: colors.primaryText, fontWeight: "600" }]}>
            Guardar comida
          </Text>
        </Pressable>
      </View>
    </ModalFrame>
  );
}

interface BowelQuickModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (scale: number, note?: string) => ActionResult<unknown>;
}

export function BowelQuickModal({
  visible,
  onClose,
  onSubmit,
}: BowelQuickModalProps) {
  const { colors } = useTheme();
  const [selectedScale, setSelectedScale] = useState<number>(4);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const selectedOption =
    BOWEL_SCALE_OPTIONS.find((item) => item.value === selectedScale) ??
    BOWEL_SCALE_OPTIONS[3];

  const handleSave = () => {
    const result = onSubmit(selectedScale, note);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setNote("");
    setError(null);
    onClose();
  };

  return (
    <ModalFrame
      visible={visible}
      title="Registrar deposición"
      subtitle="Escala visual 1–7 para tu bitácora personal."
      onClose={() => {
        setError(null);
        onClose();
      }}
    >
      <View style={styles.block}>
        <Text style={[typeScale.label, { color: colors.text }]}>
          Selecciona el tipo (1–7)
        </Text>
        <View style={styles.scaleGrid}>
          {BOWEL_SCALE_OPTIONS.map((option) => {
            const isSelected = option.value === selectedScale;
            return (
              <Pressable
                key={option.value}
                onPress={() => setSelectedScale(option.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${option.shortLabel}: ${option.description}`}
                style={[
                  styles.scaleTile,
                  {
                    backgroundColor: isSelected ? colors.primarySoft : colors.surfaceMuted,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    typeScale.metric,
                    {
                      fontSize: 18,
                      lineHeight: 22,
                      color: isSelected ? colors.primary : colors.text,
                    },
                  ]}
                >
                  {option.value}
                </Text>
                <View style={styles.scaleDotsRow}>
                  {Array.from({ length: 7 }).map((_, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.scaleDot,
                        {
                          backgroundColor:
                            idx < option.value
                              ? isSelected
                                ? colors.primary
                                : colors.textMuted
                              : colors.border,
                        },
                      ]}
                    />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>

        {selectedOption ? (
          <View
            style={[
              styles.scaleSummaryBox,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primary,
              },
            ]}
          >
            <Text style={[typeScale.label, { color: colors.primary, fontWeight: "600" }]}>
              {selectedOption.shortLabel}
            </Text>
            <Text style={[typeScale.body, { color: colors.text }]}>
              {selectedOption.description}
            </Text>
          </View>
        ) : null}

        <View style={styles.field}>
          <Text style={[typeScale.label, { color: colors.textMuted }]}>
            Nota opcional
          </Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Ej. Sin molestias, después del desayuno"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Nota opcional de deposición"
            multiline
            style={[
              styles.input,
              styles.multilineInput,
              typeScale.body,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
          />
        </View>

        {error ? (
          <Text
            accessibilityRole="alert"
            style={[typeScale.caption, { color: colors.danger }]}
          >
            {error}
          </Text>
        ) : null}

        <Pressable
          onPress={handleSave}
          accessibilityRole="button"
          accessibilityLabel="Guardar registro de deposición"
          style={[styles.primaryButton, { backgroundColor: colors.primary }]}
        >
          <Text style={[typeScale.label, { color: colors.primaryText, fontWeight: "600" }]}>
            Guardar deposición
          </Text>
        </Pressable>
      </View>
    </ModalFrame>
  );
}

interface WeightQuickModalProps {
  visible: boolean;
  lastWeightKg?: number;
  onClose: () => void;
  onSubmit: (weightKg: number, note?: string) => ActionResult<unknown>;
}

export function WeightQuickModal({
  visible,
  lastWeightKg,
  onClose,
  onSubmit,
}: WeightQuickModalProps) {
  const { colors } = useTheme();
  const [weightText, setWeightText] = useState(
    lastWeightKg !== undefined ? String(lastWeightKg) : ""
  );
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    const parsed = parseDecimalInput(weightText);
    if (parsed === null) {
      setError("Ingresa un peso válido en kilogramos (por ejemplo, 72.5).");
      return;
    }

    const result = onSubmit(parsed, note);
    if (!result.ok) {
      setError(result.error);
      return;
    }

    setNote("");
    setError(null);
    onClose();
  };

  return (
    <ModalFrame
      visible={visible}
      title="Registrar peso"
      subtitle="Seguimiento personal en kilogramos."
      onClose={() => {
        setError(null);
        onClose();
      }}
    >
      <View style={styles.block}>
        <View style={styles.field}>
          <Text style={[typeScale.label, { color: colors.text }]}>Peso (kg)</Text>
          <TextInput
            value={weightText}
            onChangeText={setWeightText}
            keyboardType="decimal-pad"
            placeholder={lastWeightKg !== undefined ? String(lastWeightKg) : "72.5"}
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Peso corporal en kilogramos"
            style={[
              styles.input,
              typeScale.body,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
          />
        </View>

        <View style={styles.field}>
          <Text style={[typeScale.label, { color: colors.textMuted }]}>
            Nota opcional
          </Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Ej. En ayunas"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Nota opcional de peso"
            style={[
              styles.input,
              typeScale.body,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
          />
        </View>

        {error ? (
          <Text
            accessibilityRole="alert"
            style={[typeScale.caption, { color: colors.danger }]}
          >
            {error}
          </Text>
        ) : null}

        <Pressable
          onPress={handleSave}
          accessibilityRole="button"
          accessibilityLabel="Guardar registro de peso"
          style={[styles.primaryButton, { backgroundColor: colors.primary }]}
        >
          <Text style={[typeScale.label, { color: colors.primaryText, fontWeight: "600" }]}>
            Guardar peso
          </Text>
        </Pressable>
      </View>
    </ModalFrame>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(20, 25, 22, 0.56)",
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
  },
  dialog: {
    width: "100%",
    maxWidth: 520,
    maxHeight: "88%",
    borderRadius: radii.card,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  dialogHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  dialogHeaderText: {
    flex: 1,
    gap: 2,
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
    width: "100%",
  },
  dialogBody: {
    gap: spacing.lg,
    paddingBottom: spacing.xs,
  },
  block: {
    gap: spacing.md,
  },
  listGap: {
    gap: spacing.sm,
  },
  repeatRow: {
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
  repeatInfo: {
    flex: 1,
    gap: 2,
  },
  repeatAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
  },
  field: {
    gap: spacing.xs,
  },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  multilineInput: {
    minHeight: 76,
    textAlignVertical: "top",
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  choiceChip: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  twoCol: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  halfCol: {
    flex: 1,
    minWidth: 140,
  },
  toggleRow: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  primaryButton: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radii.control,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  scaleGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  scaleTile: {
    minWidth: 56,
    minHeight: 56,
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: radii.control,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
  },
  scaleDotsRow: {
    flexDirection: "row",
    gap: 2,
  },
  scaleDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  scaleSummaryBox: {
    borderWidth: 1,
    borderRadius: radii.control,
    padding: spacing.md,
    gap: 2,
  },
});
