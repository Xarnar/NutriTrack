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
import type { PatchPantryItemInput } from "@/domain/schemas";
import type { PantryItem } from "@/domain/types";
import type { ActionResult, AddPantryItemInput } from "@/state/storeCore";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing, TOUCH_TARGET_MIN, typeScale } from "@/theme/tokens";
import { parseDecimalInput } from "@/utils/formatters";

const UNIT_PRESETS = ["g", "kg", "ml", "l", "unidad", "taza", "cda"] as const;

interface PantryItemModalProps {
  visible: boolean;
  editingItem: PantryItem | null;
  onClose: () => void;
  onCreate: (input: AddPantryItemInput) => ActionResult<PantryItem>;
  onUpdate: (
    id: string,
    patch: PatchPantryItemInput
  ) => ActionResult<PantryItem>;
}

export function PantryItemModal(props: PantryItemModalProps) {
  if (!props.visible) {
    return null;
  }
  return (
    <PantryItemModalContent
      key={props.editingItem?.id ?? "new"}
      {...props}
    />
  );
}

function PantryItemModalContent({
  visible,
  editingItem,
  onClose,
  onCreate,
  onUpdate,
}: PantryItemModalProps) {
  const { colors } = useTheme();
  const [name, setName] = useState(editingItem?.name ?? "");
  const [quantityText, setQuantityText] = useState(
    editingItem ? String(editingItem.quantity) : ""
  );
  const [unit, setUnit] = useState(editingItem?.unit ?? "g");
  const [thresholdText, setThresholdText] = useState(
    editingItem ? String(editingItem.low_stock_threshold) : "0"
  );
  const [expiresAtText, setExpiresAtText] = useState(
    editingItem?.expires_at ? editingItem.expires_at.slice(0, 10) : ""
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = () => {
    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      setError("Escribe el nombre del alimento.");
      return;
    }

    const quantity = parseDecimalInput(quantityText);
    if (quantity === null || quantity < 0) {
      setError("Ingresa una cantidad numérica válida (0 o mayor).");
      return;
    }

    const trimmedUnit = unit.trim();
    if (trimmedUnit.length === 0) {
      setError("Indica una unidad de medida (por ejemplo: g, kg, ml, unidad).");
      return;
    }

    const threshold =
      thresholdText.trim().length === 0 ? 0 : parseDecimalInput(thresholdText);
    if (threshold === null || threshold < 0) {
      setError("El umbral de stock bajo debe ser un número mayor o igual a 0.");
      return;
    }

    const trimmedExpiry = expiresAtText.trim();

    if (editingItem) {
      const result = onUpdate(editingItem.id, {
        name: trimmedName,
        quantity,
        unit: trimmedUnit,
        low_stock_threshold: threshold,
        expires_at: trimmedExpiry.length > 0 ? trimmedExpiry : null,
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
      quantity,
      unit: trimmedUnit,
      low_stock_threshold: threshold,
      expires_at: trimmedExpiry.length > 0 ? trimmedExpiry : undefined,
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onClose();
  };

  const title = editingItem ? "Editar alimento" : "Añadir a despensa";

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
                Cantidad actual, umbral de aviso y fecha de vencimiento opcional.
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
                Nombre del alimento
              </Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Ej. Pechuga de pollo, Avena, Huevos"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Nombre del alimento"
                style={[
                  styles.input,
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
                  Cantidad
                </Text>
                <TextInput
                  value={quantityText}
                  onChangeText={setQuantityText}
                  keyboardType="decimal-pad"
                  placeholder="Ej. 500"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Cantidad disponible"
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
                  Unidad
                </Text>
                <TextInput
                  value={unit}
                  onChangeText={setUnit}
                  placeholder="g, kg, ml, unidad"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Unidad de medida"
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
              </View>
            </View>

            <View style={styles.presetRow}>
              {UNIT_PRESETS.map((preset) => {
                const selected = unit.trim().toLowerCase() === preset;
                return (
                  <Pressable
                    key={preset}
                    onPress={() => setUnit(preset)}
                    accessibilityRole="button"
                    accessibilityLabel={`Usar unidad ${preset}`}
                    accessibilityState={{ selected }}
                    style={[
                      styles.unitChip,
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
                        typeScale.caption,
                        {
                          color: selected ? colors.primary : colors.textMuted,
                          fontWeight: selected ? "600" : "400",
                        },
                      ]}
                    >
                      {preset}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.rowFields}>
              <View style={styles.halfField}>
                <Text style={[typeScale.label, { color: colors.text }]}>
                  Umbral stock bajo
                </Text>
                <TextInput
                  value={thresholdText}
                  onChangeText={setThresholdText}
                  keyboardType="decimal-pad"
                  placeholder="Ej. 150"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Umbral de stock bajo"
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
                  Vence (opcional)
                </Text>
                <TextInput
                  value={expiresAtText}
                  onChangeText={setExpiresAtText}
                  placeholder="AAAA-MM-DD"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Fecha de vencimiento opcional en formato AAAA-MM-DD"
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
                  editingItem
                    ? "Guardar cambios del alimento"
                    : "Guardar alimento en despensa"
                }
                style={[
                  styles.primaryButton,
                  { backgroundColor: colors.primary },
                ]}
              >
                <Text style={[typeScale.label, { color: colors.primaryText }]}>
                  {editingItem ? "Guardar cambios" : "Añadir a despensa"}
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
  presetRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  unitChip: {
    minHeight: 34,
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
