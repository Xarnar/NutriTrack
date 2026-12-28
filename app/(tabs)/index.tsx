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
import {
  computeDailySummary,
  GOAL_MODE_LABELS,
} from "@/domain/goals";
import { useNutriTrack } from "@/state/NutriTrackProvider";
import { getFrequentMeals } from "@/state/storeCore";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing, TOUCH_TARGET_MIN, typeScale } from "@/theme/tokens";
import {
  formatOutboxStatus,
  formatTimeShort,
  getBowelScaleInfo,
  MEAL_TYPE_LABELS,
} from "@/utils/formatters";

export default function TodayScreen() {
  const { colors, isDark, toggleScheme } = useTheme();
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

  const handleQuickWater = (amountMl: number) => {
    const result = addWaterLog(amountMl);
    if (result.ok) {
      setFeedback(`+${amountMl} ml de agua registrados.`);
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
      subtitle="Bitácora rápida de comidas, agua, deposición y peso."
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
          <Pressable
            onPress={toggleScheme}
            accessibilityRole="button"
            accessibilityLabel={isDark ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
            style={[
              styles.iconButton,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Feather name={isDark ? "sun" : "moon"} size={18} color={colors.text} />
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

      {/* Bloque protagonista: progreso real del día */}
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

        <View style={styles.metricRow}>
          <View style={styles.metricBlock}>
            <Text style={[typeScale.label, { color: colors.textMuted }]}>
              Energía de hoy
            </Text>
            <Text style={[typeScale.metric, { color: colors.text }]}>
              {summary.consumed_kcal} kcal
            </Text>
            <Text style={[typeScale.caption, { color: colors.textMuted }]}>
              {summary.remaining_kcal > 0
                ? `Faltan ${summary.remaining_kcal} de ${goalConfig.daily_kcal_target}`
                : `Meta de ${goalConfig.daily_kcal_target} kcal alcanzada`}
            </Text>
          </View>

          <View style={styles.metricDivider} />

          <View style={styles.metricBlock}>
            <Text style={[typeScale.label, { color: colors.textMuted }]}>
              Proteína
            </Text>
            <Text style={[typeScale.metric, { color: colors.text }]}>
              {summary.consumed_protein_g} g
            </Text>
            <Text style={[typeScale.caption, { color: colors.textMuted }]}>
              {summary.remaining_protein_g > 0
                ? `Faltan ${summary.remaining_protein_g} g`
                : `Meta de ${goalConfig.daily_protein_g_target} g lista`}
            </Text>
          </View>

          <View style={styles.metricDivider} />

          <View style={styles.metricBlock}>
            <Text style={[typeScale.label, { color: colors.textMuted }]}>
              Agua
            </Text>
            <Text style={[typeScale.metric, { color: colors.water }]}>
              {summary.consumed_water_ml} ml
            </Text>
            <Text style={[typeScale.caption, { color: colors.textMuted }]}>
              {summary.remaining_water_ml > 0
                ? `Faltan ${summary.remaining_water_ml} ml`
                : `Meta de ${goalConfig.daily_water_ml_target} ml lista`}
            </Text>
          </View>
        </View>

        <View style={styles.barsGroup}>
          <View style={styles.barHeader}>
            <Text style={[typeScale.caption, { color: colors.textMuted }]}>
              Progreso calórico ({summary.kcal_percent}%)
            </Text>
            <Text style={[typeScale.caption, { color: colors.textMuted }]}>
              Proteína {summary.protein_percent}% · Agua {summary.water_percent}%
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
        </View>

        <Text style={[typeScale.caption, { color: colors.textMuted }]}>
          {summary.notice}
        </Text>
      </Card>

      {/* Fila de acciones rápidas (1-2 toques, >= 44px) */}
      <View style={styles.sectionBlock}>
        <View style={styles.rowBetween}>
          <Text style={[typeScale.section, { color: colors.text }]}>
            Registros rápidos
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

        <View style={styles.quickRow}>
          <Pressable
            onPress={() => handleQuickWater(250)}
            accessibilityRole="button"
            accessibilityLabel="Registrar más 250 mililitros de agua"
            style={[
              styles.quickChip,
              { backgroundColor: colors.waterSoft, borderColor: colors.water },
            ]}
          >
            <Feather name="droplet" size={16} color={colors.water} />
            <Text style={[typeScale.label, { color: colors.water }]}>+250 ml</Text>
          </Pressable>

          <Pressable
            onPress={() => handleQuickWater(500)}
            accessibilityRole="button"
            accessibilityLabel="Registrar más 500 mililitros de agua"
            style={[
              styles.quickChip,
              { backgroundColor: colors.waterSoft, borderColor: colors.water },
            ]}
          >
            <Feather name="droplet" size={16} color={colors.water} />
            <Text style={[typeScale.label, { color: colors.water }]}>+500 ml</Text>
          </Pressable>

          <Pressable
            onPress={() => setMealModalOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Registrar o repetir comida"
            style={[
              styles.quickChip,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Feather name="repeat" size={16} color={colors.text} />
            <Text style={[typeScale.label, { color: colors.text }]}>
              Repetir / añadir comida
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setBowelModalOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Registrar deposición en escala del 1 al 7"
            style={[
              styles.quickChip,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Feather name="activity" size={16} color={colors.text} />
            <Text style={[typeScale.label, { color: colors.text }]}>Deposición</Text>
          </Pressable>

          <Pressable
            onPress={() => setWeightModalOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Registrar peso en kilogramos"
            style={[
              styles.quickChip,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Feather name="bar-chart-2" size={16} color={colors.text} />
            <Text style={[typeScale.label, { color: colors.text }]}>Peso</Text>
          </Pressable>
        </View>
      </View>

      {/* Tarjeta destacada terracota suave */}
      <Card tone="accent">
        <View style={styles.rowBetween}>
          <Badge label="Sin repetir comidas" variant="accent" />
          <Feather name="clock" size={16} color={colors.accentText} />
        </View>
        <Text style={[typeScale.title, { color: colors.text }]}>
          ¿Qué puedo cocinar hoy?
        </Text>
        <Text style={[typeScale.body, { color: colors.textMuted }]}>
          Explora tus recetas y cruza tu despensa con el tiempo disponible para variar sin repetir.
        </Text>
        <Link href="/recipes" asChild>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ir a recetas para ver sugerencias"
            style={StyleSheet.flatten([
              styles.accentLinkButton,
              { backgroundColor: colors.accent },
            ])}
          >
            <Text style={[typeScale.label, { color: colors.accentOnFill, fontWeight: "600" }]}>
              Explorar recetas
            </Text>
            <Feather name="arrow-right" size={16} color={colors.accentOnFill} />
          </Pressable>
        </Link>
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
            title="Todavía no hay registros hoy"
            description="Usa los botones rápidos de arriba para sumar agua en un toque, registrar una comida, tu peso o una deposición."
            hint="Todo se guarda al instante en tu dispositivo y queda listo en cola local."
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
                      <Text style={[typeScale.body, { color: colors.text, fontWeight: "600" }]}>
                        {meal.name}
                      </Text>
                      <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                        {MEAL_TYPE_LABELS[meal.meal_type]} · {formatTimeShort(meal.logged_at)} ·{" "}
                        {meal.kcal} kcal · {meal.protein_g} g prot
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

            {todayWater.length > 0 || todayBowel.length > 0 || todayWeight.length > 0 ? (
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
                      <Text style={[typeScale.body, { color: colors.water, fontWeight: "600" }]}>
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
                      <Text style={[typeScale.body, { color: colors.text, fontWeight: "600" }]}>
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
                        <Text style={[typeScale.body, { color: colors.text, fontWeight: "600" }]}>
                          Deposición · {scaleInfo.shortLabel}
                        </Text>
                        <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                          {formatTimeShort(entry.logged_at)} · {scaleInfo.description}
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
    gap: spacing.md,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  metricRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  metricBlock: {
    minWidth: 108,
    flex: 1,
    gap: 2,
  },
  metricDivider: {
    width: 1,
    height: 44,
    backgroundColor: "rgba(128, 128, 128, 0.2)",
  },
  barsGroup: {
    gap: spacing.xs,
  },
  barHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  progressTrack: {
    height: 8,
    borderRadius: radii.pill,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: radii.pill,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  quickRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  quickChip: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  accentLinkButton: {
    marginTop: spacing.xs,
    minHeight: TOUCH_TARGET_MIN,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
  },
  logsContainer: {
    gap: spacing.md,
  },
  listCard: {
    gap: spacing.sm,
  },
  logRow: {
    borderTopWidth: 1,
    paddingTop: spacing.sm,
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
