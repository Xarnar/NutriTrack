import React, { useMemo, useState } from "react";
import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { PantryItemModal } from "@/components/PantryItemModal";
import { ScreenContainer } from "@/components/ScreenContainer";
import { diffCalendarDays, getPantryAlerts } from "@/domain/pantry";
import type { PantryItem } from "@/domain/types";
import { useNutriTrack } from "@/state/NutriTrackProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing, TOUCH_TARGET_MIN, typeScale } from "@/theme/tokens";
import {
  formatIsoDateShort,
  formatOutboxStatus,
  formatQuantity,
  PANTRY_STATUS_LABELS,
} from "@/utils/formatters";

export default function PantryScreen() {
  const { colors } = useTheme();
  const {
    isHydrated,
    storageError,
    pantryItems,
    pendingOutboxCount,
    todayDateISO,
    addPantryItem,
    updatePantryItem,
    deletePantryItem,
    refreshData,
  } = useNutriTrack();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const activeItems = useMemo(
    () =>
      pantryItems
        .filter((item) => item.status !== "archived")
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name, "es")),
    [pantryItems]
  );

  const alerts = useMemo(
    () => getPantryAlerts(activeItems, todayDateISO, 3),
    [activeItems, todayDateISO]
  );

  const totalAlerts =
    alerts.expired.length +
    alerts.expiring_soon.length +
    alerts.low_stock.length;

  const openCreateModal = () => {
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEditModal = (item: PantryItem) => {
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleAdjustQuantity = (item: PantryItem, delta: number) => {
    const nextQuantity = Math.max(0, Math.round((item.quantity + delta) * 100) / 100);
    const result = updatePantryItem(item.id, { quantity: nextQuantity });
    if (result.ok) {
      setFeedback(
        `${item.name}: ${formatQuantity(nextQuantity)} ${item.unit}.`
      );
    } else {
      setFeedback(result.error);
    }
  };

  const handleDelete = (item: PantryItem) => {
    const result = deletePantryItem(item.id);
    if (result.ok) {
      setFeedback(`Se eliminó «${item.name}» de tu despensa.`);
    } else {
      setFeedback(result.error);
    }
  };

  const getExpiryLabel = (item: PantryItem): { text: string; color: string } | null => {
    if (!item.expires_at) {
      return null;
    }
    const days = diffCalendarDays(todayDateISO, item.expires_at);
    const shortDate = formatIsoDateShort(item.expires_at);
    if (days === null) {
      return { text: `Vence ${shortDate}`, color: colors.textMuted };
    }
    if (days < 0) {
      return {
        text: `Vencido (${shortDate})`,
        color: colors.danger,
      };
    }
    if (days === 0) {
      return {
        text: "Vence hoy",
        color: colors.warning,
      };
    }
    if (days <= 3) {
      return {
        text: `Vence en ${days} ${days === 1 ? "día" : "días"} (${shortDate})`,
        color: colors.warning,
      };
    }
    return {
      text: `Vence ${shortDate}`,
      color: colors.textMuted,
    };
  };

  return (
    <ScreenContainer
      title="Despensa"
      subtitle="Inventario local con alertas de vencimiento y stock bajo priorizadas arriba."
      onRefresh={refreshData}
      rightAction={
        <Pressable
          onPress={openCreateModal}
          accessibilityRole="button"
          accessibilityLabel="Añadir alimento a la despensa"
          style={[styles.addButton, { backgroundColor: colors.primary }]}
        >
          <Feather name="plus" size={18} color={colors.primaryText} />
          <Text style={[typeScale.label, { color: colors.primaryText }]}>
            Añadir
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
          label={`${activeItems.length} ${activeItems.length === 1 ? "alimento" : "alimentos"}`}
          variant="primary"
        />
        <Badge label={formatOutboxStatus(pendingOutboxCount)} variant="neutral" />
      </View>

      {feedback ? (
        <Card tone="primary" style={styles.feedbackCard}>
          <Text style={[typeScale.caption, { color: colors.primary }]}>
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
            Cargando tu despensa local…
          </Text>
        </Card>
      ) : activeItems.length === 0 ? (
        <EmptyState
          icon="package"
          title="Tu despensa está vacía"
          description="Añade los alimentos que tienes en casa con cantidad, unidad, umbral de stock bajo y fecha de vencimiento opcional. Así NutriTrack sabrá qué puedes cocinar hoy."
          hint="Toca «Añadir» arriba para registrar tu primer alimento."
        />
      ) : (
        <>
          {/* Bloque priorizado de alertas */}
          {totalAlerts > 0 ? (
            <Card tone="accent" style={styles.alertsCard}>
              <View style={styles.rowBetween}>
                <Text style={[typeScale.section, { color: colors.text }]}>
                  Prioridad en despensa
                </Text>
                <Badge
                  label={`${totalAlerts} ${totalAlerts === 1 ? "aviso" : "avisos"}`}
                  variant="accent"
                />
              </View>

              {alerts.expired.length > 0 ? (
                <View style={styles.alertGroup}>
                  <Text style={[typeScale.label, { color: colors.danger }]}>
                    Vencidos ({alerts.expired.length})
                  </Text>
                  <View style={styles.alertChipWrap}>
                    {alerts.expired.map((item) => (
                      <Pressable
                        key={`exp-${item.id}`}
                        onPress={() => openEditModal(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Revisar producto vencido ${item.name}`}
                        style={[
                          styles.alertPill,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.danger,
                          },
                        ]}
                      >
                        <Text style={[typeScale.caption, { color: colors.danger }]}>
                          {item.name} ·{" "}
                          {item.expires_at
                            ? formatIsoDateShort(item.expires_at)
                            : "vencido"}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              {alerts.expiring_soon.length > 0 ? (
                <View style={styles.alertGroup}>
                  <Text style={[typeScale.label, { color: colors.warning }]}>
                    Vencen pronto ({alerts.expiring_soon.length})
                  </Text>
                  <View style={styles.alertChipWrap}>
                    {alerts.expiring_soon.map((item) => (
                      <Pressable
                        key={`soon-${item.id}`}
                        onPress={() => openEditModal(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Revisar vencimiento próximo de ${item.name}`}
                        style={[
                          styles.alertPill,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.warning,
                          },
                        ]}
                      >
                        <Text style={[typeScale.caption, { color: colors.warning }]}>
                          {item.name} ·{" "}
                          {item.expires_at
                            ? formatIsoDateShort(item.expires_at)
                            : "pronto"}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              {alerts.low_stock.length > 0 ? (
                <View style={styles.alertGroup}>
                  <Text style={[typeScale.label, { color: colors.accentText }]}>
                    Stock bajo o agotado ({alerts.low_stock.length})
                  </Text>
                  <View style={styles.alertChipWrap}>
                    {alerts.low_stock.map((item) => (
                      <Pressable
                        key={`low-${item.id}`}
                        onPress={() => openEditModal(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Reponer o editar ${item.name}`}
                        style={[
                          styles.alertPill,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.accent,
                          },
                        ]}
                      >
                        <Text style={[typeScale.caption, { color: colors.accentText }]}>
                          {item.name} · {formatQuantity(item.quantity)} {item.unit}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
            </Card>
          ) : null}

          {/* Inventario completo */}
          <View style={styles.listSection}>
            <Text style={[typeScale.section, { color: colors.text }]}>
              Inventario ({activeItems.length})
            </Text>

            {activeItems.map((item) => {
              const expiryInfo = getExpiryLabel(item);
              const isLow =
                item.status === "low" ||
                item.status === "out" ||
                item.quantity <= item.low_stock_threshold;

              return (
                <Card key={item.id} style={styles.itemCard}>
                  <View style={styles.itemTopRow}>
                    <View style={styles.itemTitleBlock}>
                      <Text style={[typeScale.section, { color: colors.text }]}>
                        {item.name}
                      </Text>
                      <View style={styles.itemMetaRow}>
                        <Badge
                          label={PANTRY_STATUS_LABELS[item.status]}
                          variant={isLow ? "accent" : "primary"}
                        />
                        {item.low_stock_threshold > 0 ? (
                          <Text
                            style={[
                              typeScale.caption,
                              { color: colors.textMuted },
                            ]}
                          >
                            Mínimo: {formatQuantity(item.low_stock_threshold)}{" "}
                            {item.unit}
                          </Text>
                        ) : null}
                        {expiryInfo ? (
                          <Text
                            style={[
                              typeScale.caption,
                              { color: expiryInfo.color, fontWeight: "600" },
                            ]}
                          >
                            {expiryInfo.text}
                          </Text>
                        ) : null}
                      </View>
                    </View>

                    <View style={styles.itemIconActions}>
                      <Pressable
                        onPress={() => openEditModal(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Editar ${item.name}`}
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
                        onPress={() => handleDelete(item)}
                        accessibilityRole="button"
                        accessibilityLabel={`Eliminar ${item.name} de la despensa`}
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

                  <View
                    style={[
                      styles.quantityRow,
                      { borderTopColor: colors.border },
                    ]}
                  >
                    <View style={styles.quantityDisplay}>
                      <Text style={[typeScale.metric, { color: colors.text }]}>
                        {formatQuantity(item.quantity)}
                      </Text>
                      <Text
                        style={[typeScale.label, { color: colors.textMuted }]}
                      >
                        {item.unit}
                      </Text>
                    </View>

                    <View style={styles.stepperGroup}>
                      <Pressable
                        onPress={() => handleAdjustQuantity(item, -1)}
                        disabled={item.quantity <= 0}
                        accessibilityRole="button"
                        accessibilityLabel={`Restar 1 ${item.unit} de ${item.name}`}
                        style={[
                          styles.stepButton,
                          {
                            backgroundColor: colors.surfaceMuted,
                            borderColor: colors.border,
                            opacity: item.quantity <= 0 ? 0.45 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typeScale.label,
                            styles.monoText,
                            { color: colors.text },
                          ]}
                        >
                          -1
                        </Text>
                      </Pressable>

                      <Pressable
                        onPress={() => handleAdjustQuantity(item, 1)}
                        accessibilityRole="button"
                        accessibilityLabel={`Sumar 1 ${item.unit} a ${item.name}`}
                        style={[
                          styles.stepButton,
                          {
                            backgroundColor: colors.primarySoft,
                            borderColor: colors.primary,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typeScale.label,
                            styles.monoText,
                            { color: colors.primary },
                          ]}
                        >
                          +1
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </Card>
              );
            })}
          </View>
        </>
      )}

      <PantryItemModal
        visible={modalOpen}
        editingItem={editingItem}
        onClose={() => setModalOpen(false)}
        onCreate={(input) => {
          const result = addPantryItem(input);
          if (result.ok) {
            setFeedback(`Se añadió «${result.data.name}» a tu despensa.`);
          }
          return result;
        }}
        onUpdate={(id, patch) => {
          const result = updatePantryItem(id, patch);
          if (result.ok) {
            setFeedback(`Se actualizó «${result.data.name}».`);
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
    paddingVertical: spacing.sm,
  },
  feedbackDismiss: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  alertsCard: {
    gap: spacing.md,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  alertGroup: {
    gap: spacing.xs,
  },
  alertChipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  alertPill: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: "center",
  },
  listSection: {
    gap: spacing.md,
  },
  itemCard: {
    gap: spacing.md,
  },
  itemTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  itemTitleBlock: {
    flex: 1,
    gap: spacing.xs,
  },
  itemMetaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: spacing.sm,
  },
  itemIconActions: {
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
  quantityRow: {
    borderTopWidth: 1,
    paddingTop: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  quantityDisplay: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: spacing.xs,
  },
  stepperGroup: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  stepButton: {
    minWidth: TOUCH_TARGET_MIN + 8,
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  monoText: {
    fontFamily: typeScale.metric.fontFamily,
  },
});
