import React, { useMemo, useState } from "react";
import { Feather } from "@expo/vector-icons";
import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AccountSyncModal } from "@/components/AccountSyncModal";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import {
  BowelQuickModal,
  MealQuickModal,
  WeightQuickModal,
} from "@/components/QuickLogModals";
import { ScreenContainer } from "@/components/ScreenContainer";
import { computeDailySummary, GOAL_MODE_LABELS } from "@/domain/goals";
import { useNutriTrack } from "@/state/NutriTrackProvider";
import { getFrequentMeals } from "@/state/storeCore";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing, TOUCH_TARGET_MIN, typeScale } from "@/theme/tokens";
import {
  formatOutboxStatus,
  formatTimeShort,
  formatTodayDateLabel,
  getBowelScaleInfo,
  MEAL_TYPE_LABELS,
} from "@/utils/formatters";

export default function TodayScreen() {
  const { colors } = useTheme();
  const {
    isHydrated,
    storageError,
    authStatus,
    syncStatus,
    goalConfig,
    mealLogs,
    waterLogs,
    bowelLogs,
    weightLogs,
    pendingOutboxCount,
    todayDateISO,
    refreshData,
    addWaterLog,
    addMealLog,
    duplicateMealLog,
    addBowelLog,
    addWeightLog,
    deleteMealLog,
    deleteWaterLog,
    deleteBowelLog,
    deleteWeightLog,
  } = useNutriTrack();

  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [bowelModalOpen, setBowelModalOpen] = useState(false);
  const [weightModalOpen, setWeightModalOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const summary = useMemo(
    () => computeDailySummary(goalConfig, mealLogs, waterLogs, todayDateISO),
    [goalConfig, mealLogs, waterLogs, todayDateISO]
  );

  const frequentMeals = useMemo(() => getFrequentMeals(mealLogs, 6), [mealLogs]);

  const todayMeals = useMemo(
    () => mealLogs.filter((item) => item.logged_at.slice(0, 10) === todayDateISO),
    [mealLogs, todayDateISO]
  );

  const todayWater = useMemo(
    () => waterLogs.filter((item) => item.logged_at.slice(0, 10) === todayDateISO),
    [waterLogs, todayDateISO]
  );

  const todayBowel = useMemo(
    () => bowelLogs.filter((item) => item.logged_at.slice(0, 10) === todayDateISO),
    [bowelLogs, todayDateISO]
  );

  const todayWeight = useMemo(
    () => weightLogs.filter((item) => item.logged_at.slice(0, 10) === todayDateISO),
    [weightLogs, todayDateISO]
  );

  const hasAnyTodayLog =
    todayMeals.length > 0 ||
    todayWater.length > 0 ||
    todayBowel.length > 0 ||
    todayWeight.length > 0;

  const latestWeightKg = weightLogs[0]?.weight_kg;
  const todayLabel = useMemo(
    () => formatTodayDateLabel(todayDateISO),
    [todayDateISO]
  );

  const handleQuickWater = (amountMl: number) => {
    const result = addWaterLog(amountMl);
    if (result.ok) {
      setFeedback(`+${amountMl} ml de agua registrados.`);
    } else {
      setFeedback(result.error);
    }
  };

  const handleQuickBowel = () => {
    const result = addBowelLog(4);
    if (result.ok) {
      setFeedback("Deposición registrada (Sí, fui hoy · tipo 4).");
    } else {
      setFeedback(result.error);
    }
  };

  const handleRepeatMeal = (mealId: string, mealName: string) => {
    const result = duplicateMealLog(mealId);
    if (result.ok) {
      setFeedback(`Comida repetida: ${mealName}.`);
    } else {
      setFeedback(result.error);
    }
  };

  const outboxStatusText = formatOutboxStatus(pendingOutboxCount);

  return (
    <ScreenContainer
      title="Hoy"
      subtitle={todayLabel}
      onRefresh={refreshData}
      rightAction={
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => setAccountModalOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Abrir cuenta y estado de sincronización"
            style={[
              styles.iconButton,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Feather
              name={
                authStatus === "signed_in"
                  ? syncStatus === "error"
                    ? "cloud-off"
                    : "cloud"
                  : "user"
              }
              size={18}
              color={
                authStatus === "signed_in"
                  ? syncStatus === "error"
                    ? colors.danger
                    : colors.primary
                  : colors.text
              }
            />
          </Pressable>
          <Link href="/progress" asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Abrir progreso y configuración de metas"
              style={StyleSheet.flatten([
                styles.iconButton,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ])}
            >
              <Feather name="trending-up" size={18} color={colors.primary} />
            </Pressable>
          </Link>
        </View>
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

      {/* Bloque protagonista compacto con aire vertical */}
      <Card tone="default" style={styles.heroCard}>
        <View style={styles.rowBetween}>
          <Badge
            label={`Meta: ${GOAL_MODE_LABELS[goalConfig.mode]}`}
            variant="primary"
          />
          <Text style={[typeScale.caption, { color: colors.textMuted }]}>
            {isHydrated ? outboxStatusText : "Cargando datos locales…"}
          </Text>
        </View>

        <View style={styles.energyHero}>
          <View style={styles.rowBetween}>
            <Text style={[typeScale.label, { color: colors.textMuted }]}>
              Energía de hoy
            </Text>
            <Text style={[typeScale.caption, { color: colors.primary, fontWeight: "600" }]}>
              {summary.kcal_percent}%
            </Text>
          </View>
          <View style={styles.energyValueRow}>
            <Text style={[typeScale.metric, styles.energyMetric, { color: colors.text }]}>
              {summary.consumed_kcal}
            </Text>
            <Text style={[typeScale.body, { color: colors.textMuted }]}>
              / {goalConfig.daily_kcal_target} kcal
            </Text>
          </View>
          <View
            style={[styles.progressTrack, { backgroundColor: colors.surfaceMuted }]}
            accessibilityRole="progressbar"
            accessibilityLabel={`Progreso calórico diario: ${summary.kcal_percent} por ciento`}
          >
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: colors.primary,
                  width: `${summary.kcal_bar_percent}%`,
                },
              ]}
            />
          </View>
          <Text style={[typeScale.caption, { color: colors.textMuted }]}>
            {summary.remaining_kcal > 0
              ? `Faltan ${summary.remaining_kcal} kcal para completar tu meta diaria.`
              : `Meta de ${goalConfig.daily_kcal_target} kcal alcanzada hoy.`}
          </Text>
        </View>

        <View style={[styles.secondaryMetrics, { borderTopColor: colors.border }]}>
          <View style={styles.secondaryMetricItem}>
            <Text style={[typeScale.label, { color: colors.textMuted }]}>
              Proteína
            </Text>
            <Text style={[typeScale.metric, { color: colors.text }]}>
              {summary.consumed_protein_g} g
            </Text>
            <Text style={[typeScale.caption, { color: colors.textMuted }]}>
              {summary.remaining_protein_g > 0
                ? `Faltan ${summary.remaining_protein_g} g (${summary.protein_percent}%)`
                : `Meta de ${goalConfig.daily_protein_g_target} g lista`}
            </Text>
          </View>

          <View style={[styles.secondaryDivider, { backgroundColor: colors.border }]} />

          <View style={styles.secondaryMetricItem}>
            <Text style={[typeScale.label, { color: colors.textMuted }]}>
              Agua
            </Text>
            <Text style={[typeScale.metric, { color: colors.water }]}>
              {summary.consumed_water_ml} ml
            </Text>
            <Text style={[typeScale.caption, { color: colors.textMuted }]}>
              {summary.remaining_water_ml > 0
                ? `Faltan ${summary.remaining_water_ml} ml (${summary.water_percent}%)`
                : `Meta de ${goalConfig.daily_water_ml_target} ml lista`}
            </Text>
          </View>
        </View>
      </Card>

      {/* Acciones rápidas en cuadrícula limpia 2x2 */}
      <View style={styles.sectionBlock}>
        <View style={styles.rowBetween}>
          <Text style={[typeScale.section, { color: colors.text }]}>
            Acciones rápidas
          </Text>
          {feedback ? (
            <Text
              accessibilityLiveRegion="polite"
              style={[typeScale.caption, { color: colors.primary }]}
            >
              {feedback}
            </Text>
          ) : null}
        </View>

        <View style={styles.quickGrid}>
          <View style={styles.quickGridRow}>
            <Pressable
              onPress={() => handleQuickWater(250)}
              accessibilityRole="button"
              accessibilityLabel="Registrar más 250 mililitros de agua"
              style={[
                styles.quickTile,
                {
                  backgroundColor: colors.waterSoft,
                  borderColor: colors.water,
                },
              ]}
            >
              <Feather name="droplet" size={18} color={colors.water} />
              <View style={styles.quickTileText}>
                <Text style={[typeScale.label, { color: colors.water, fontWeight: "600" }]}>
                  +250 ml agua
                </Text>
                <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                  1 toque
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => setMealModalOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Registrar o repetir comida"
              style={[
                styles.quickTile,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Feather name="coffee" size={18} color={colors.primary} />
              <View style={styles.quickTileText}>
                <Text style={[typeScale.label, { color: colors.text, fontWeight: "600" }]}>
                  Comida
                </Text>
                <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                  Catálogo o frecuente
                </Text>
              </View>
            </Pressable>
          </View>

          <View style={styles.quickGridRow}>
            <Pressable
              onPress={handleQuickBowel}
              accessibilityRole="button"
              accessibilityLabel="Registrar deposición rápida: sí, fui hoy, escala 4"
              style={[
                styles.quickTile,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Feather name="check-circle" size={18} color={colors.primary} />
              <View style={styles.quickTileText}>
                <Text style={[typeScale.label, { color: colors.text, fontWeight: "600" }]}>
                  Deposición
                </Text>
                <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                  Sí, fui hoy
                </Text>
              </View>
            </Pressable>

            <Pressable
              onPress={() => setWeightModalOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Registrar peso en kilogramos"
              style={[
                styles.quickTile,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Feather name="bar-chart-2" size={18} color={colors.text} />
              <View style={styles.quickTileText}>
                <Text style={[typeScale.label, { color: colors.text, fontWeight: "600" }]}>
                  Peso
                </Text>
                <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                  {latestWeightKg !== undefined ? `${latestWeightKg} kg` : "En kg"}
                </Text>
              </View>
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={() => setBowelModalOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Abrir detalle opcional de deposición con escala del 1 al 7 y nota"
          style={[
            styles.bowelDetailLink,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
            },
          ]}
        >
          <Feather name="sliders" size={15} color={colors.textMuted} />
          <Text style={[typeScale.caption, { color: colors.textMuted, flex: 1 }]}>
            ¿Prefieres registrar detalle de deposición? Escala 1–7 y nota opcional
          </Text>
          <Feather name="chevron-right" size={15} color={colors.textMuted} />
        </Pressable>
      </View>

      {/* Tarjeta terracota compacta: ¿Qué puedo cocinar hoy? */}
      <Card tone="accent" style={styles.cookCompactCard}>
        <View style={styles.cookCompactRow}>
          <View style={styles.cookCompactText}>
            <Text style={[typeScale.section, { color: colors.text }]}>
              ¿Qué puedo cocinar hoy?
            </Text>
            <Text style={[typeScale.caption, { color: colors.textMuted }]}>
              Cruza tu despensa y tiempo disponible sin repetir recetas.
            </Text>
          </View>
          <Link href="/recipes" asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ir a recetas para ver sugerencias de hoy"
              style={StyleSheet.flatten([
                styles.accentLinkButton,
                { backgroundColor: colors.accent },
              ])}
            >
              <Text
                style={[
                  typeScale.label,
                  { color: colors.accentOnFill, fontWeight: "600" },
                ]}
              >
                Recetas
              </Text>
              <Feather name="arrow-right" size={16} color={colors.accentOnFill} />
            </Pressable>
          </Link>
        </View>
      </Card>

      {/* Lista compacta de registros del día */}
      <View style={styles.sectionBlock}>
        <View style={styles.rowBetween}>
          <Text style={[typeScale.section, { color: colors.text }]}>
            Registros de hoy
          </Text>
          <Text style={[typeScale.caption, { color: colors.textMuted }]}>
            {todayMeals.length} comidas · {todayWater.length} agua
          </Text>
        </View>

        {!hasAnyTodayLog ? (
          <EmptyState
            icon="clipboard"
            title="Aún no hay registros hoy"
            description="Usa la cuadrícula rápida de arriba para sumar agua, una comida del catálogo, una deposición o tu peso."
            hint="Todo se guarda al instante en tu dispositivo."
          />
        ) : (
          <View style={styles.logsContainer}>
            {todayMeals.length > 0 ? (
              <Card tone="default" style={styles.listCard}>
                <Text style={[typeScale.label, { color: colors.textMuted }]}>
                  Comidas ({todayMeals.length})
                </Text>
                {todayMeals.map((meal) => (
                  <View
                    key={meal.id}
                    style={[styles.logRow, { borderTopColor: colors.border }]}
                  >
                    <View style={styles.logMain}>
                      <Text
                        style={[
                          typeScale.body,
                          { color: colors.text, fontWeight: "600" },
                        ]}
                      >
                        {meal.name}
                      </Text>
                      <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                        {MEAL_TYPE_LABELS[meal.meal_type]} ·{" "}
                        {formatTimeShort(meal.logged_at)} · {meal.kcal} kcal ·{" "}
                        {meal.protein_g} g prot
                      </Text>
                    </View>
                    <View style={styles.logActions}>
                      <Pressable
                        onPress={() => handleRepeatMeal(meal.id, meal.name)}
                        accessibilityRole="button"
                        accessibilityLabel={`Repetir comida ${meal.name}`}
                        style={[
                          styles.smallIconBtn,
                          {
                            backgroundColor: colors.primarySoft,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Feather name="repeat" size={15} color={colors.primary} />
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          deleteMealLog(meal.id);
                          setFeedback(`Comida eliminada: ${meal.name}.`);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Eliminar comida ${meal.name}`}
                        style={[
                          styles.smallIconBtn,
                          {
                            backgroundColor: colors.surfaceMuted,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Feather name="trash-2" size={15} color={colors.danger} />
                      </Pressable>
                    </View>
                  </View>
                ))}
              </Card>
            ) : null}

            {todayWater.length > 0 ||
            todayBowel.length > 0 ||
            todayWeight.length > 0 ? (
              <Card tone="default" style={styles.listCard}>
                <Text style={[typeScale.label, { color: colors.textMuted }]}>
                  Hidratación, peso y deposición
                </Text>

                {todayWater.map((entry) => (
                  <View
                    key={entry.id}
                    style={[styles.logRow, { borderTopColor: colors.border }]}
                  >
                    <View style={styles.logMain}>
                      <Text
                        style={[
                          typeScale.body,
                          { color: colors.water, fontWeight: "600" },
                        ]}
                      >
                        +{entry.amount_ml} ml de agua
                      </Text>
                      <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                        {formatTimeShort(entry.logged_at)}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        deleteWaterLog(entry.id);
                        setFeedback(`Registro de ${entry.amount_ml} ml eliminado.`);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Eliminar registro de agua de ${entry.amount_ml} mililitros`}
                      style={[
                        styles.smallIconBtn,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Feather name="trash-2" size={15} color={colors.danger} />
                    </Pressable>
                  </View>
                ))}

                {todayWeight.map((entry) => (
                  <View
                    key={entry.id}
                    style={[styles.logRow, { borderTopColor: colors.border }]}
                  >
                    <View style={styles.logMain}>
                      <Text
                        style={[
                          typeScale.body,
                          { color: colors.text, fontWeight: "600" },
                        ]}
                      >
                        Peso: {entry.weight_kg} kg
                      </Text>
                      <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                        {formatTimeShort(entry.logged_at)}
                        {entry.note ? ` · ${entry.note}` : ""}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        deleteWeightLog(entry.id);
                        setFeedback("Registro de peso eliminado.");
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Eliminar registro de peso de ${entry.weight_kg} kilogramos`}
                      style={[
                        styles.smallIconBtn,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      <Feather name="trash-2" size={15} color={colors.danger} />
                    </Pressable>
                  </View>
                ))}

                {todayBowel.map((entry) => {
                  const scaleInfo = getBowelScaleInfo(entry.scale);
                  return (
                    <View
                      key={entry.id}
                      style={[styles.logRow, { borderTopColor: colors.border }]}
                    >
                      <View style={styles.logMain}>
                        <Text
                          style={[
                            typeScale.body,
                            { color: colors.text, fontWeight: "600" },
                          ]}
                        >
                          Deposición · {scaleInfo.shortLabel}
                        </Text>
                        <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                          {formatTimeShort(entry.logged_at)} ·{" "}
                          {scaleInfo.description}
                          {entry.note ? ` · ${entry.note}` : ""}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => {
                          deleteBowelLog(entry.id);
                          setFeedback("Registro de deposición eliminado.");
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Eliminar registro de deposición ${scaleInfo.shortLabel}`}
                        style={[
                          styles.smallIconBtn,
                          {
                            backgroundColor: colors.surfaceMuted,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Feather name="trash-2" size={15} color={colors.danger} />
                      </Pressable>
                    </View>
                  );
                })}
              </Card>
            ) : null}
          </View>
        )}
      </View>

      <MealQuickModal
        visible={mealModalOpen}
        frequentMeals={frequentMeals}
        onClose={() => setMealModalOpen(false)}
        onDuplicateMeal={(mealId) => {
          const result = duplicateMealLog(mealId);
          if (result.ok) {
            setFeedback(`Comida repetida: ${result.data.name}.`);
          }
          return result;
        }}
        onAddMeal={(input) => {
          const result = addMealLog(input);
          if (result.ok) {
            setFeedback(`Comida guardada: ${result.data.name}.`);
          }
          return result;
        }}
      />

      <BowelQuickModal
        visible={bowelModalOpen}
        onClose={() => setBowelModalOpen(false)}
        onSubmit={(scale, note) => {
          const result = addBowelLog(scale, note);
          if (result.ok) {
            setFeedback(`Deposición tipo ${scale} registrada.`);
          }
          return result;
        }}
      />

      <WeightQuickModal
        visible={weightModalOpen}
        lastWeightKg={latestWeightKg}
        onClose={() => setWeightModalOpen(false)}
        onSubmit={(weightKg, note) => {
          const result = addWeightLog(weightKg, note);
          if (result.ok) {
            setFeedback(`Peso registrado: ${weightKg} kg.`);
          }
          return result;
        }}
      />

      <AccountSyncModal
        visible={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  iconButton: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  heroCard: {
    gap: spacing.lg,
    paddingVertical: spacing.lg,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  energyHero: {
    gap: spacing.sm,
  },
  energyValueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: spacing.xs,
    flexWrap: "wrap",
  },
  energyMetric: {
    fontSize: 26,
    lineHeight: 32,
  },
  progressTrack: {
    height: 10,
    borderRadius: radii.pill,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: radii.pill,
  },
  secondaryMetrics: {
    borderTopWidth: 1,
    paddingTop: spacing.md,
    flexDirection: "row",
    alignItems: "stretch",
    gap: spacing.md,
  },
  secondaryMetricItem: {
    flex: 1,
    gap: 2,
  },
  secondaryDivider: {
    width: 1,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  quickGrid: {
    gap: spacing.sm,
  },
  quickGridRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  quickTile: {
    flex: 1,
    minHeight: 62,
    borderRadius: radii.card,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  quickTileText: {
    flex: 1,
    gap: 2,
  },
  bowelDetailLink: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radii.control,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  cookCompactCard: {
    paddingVertical: spacing.md,
  },
  cookCompactRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    flexWrap: "wrap",
  },
  cookCompactText: {
    flex: 1,
    minWidth: 180,
    gap: 2,
  },
  accentLinkButton: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
  },
  logsContainer: {
    gap: spacing.md,
  },
  listCard: {
    gap: spacing.md,
  },
  logRow: {
    borderTopWidth: 1,
    paddingTop: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  logMain: {
    flex: 1,
    gap: 2,
  },
  logActions: {
    flexDirection: "row",
    gap: spacing.xs,
  },
  smallIconBtn: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    borderRadius: radii.control,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
