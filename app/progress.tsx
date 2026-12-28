import React, { useMemo, useState } from "react";
import { Feather } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AccountSyncModal } from "@/components/AccountSyncModal";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { ScreenContainer } from "@/components/ScreenContainer";
import {
  computeWeightTrend,
  DEFAULT_GOAL_PRESET,
  GOAL_MODE_LABELS,
  NON_MEDICAL_NOTICE,
  type WeightTrend,
} from "@/domain/goals";
import type { PatchGoalConfigInput } from "@/domain/schemas";
import { GOAL_MODES, type GoalConfig, type GoalMode } from "@/domain/types";
import { useNutriTrack } from "@/state/NutriTrackProvider";
import type { ActionResult } from "@/state/storeCore";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing, TOUCH_TARGET_MIN, typeScale } from "@/theme/tokens";
import {
  formatDateTimeShort,
  formatOutboxStatus,
  getBowelScaleInfo,
  parseDecimalInput,
} from "@/utils/formatters";

function formatDeltaKg(delta: number | null): string {
  if (delta === null) {
    return "—";
  }
  if (delta > 0) {
    return `+${delta} kg`;
  }
  return `${delta} kg`;
}

function formatTrendDirectionLabel(trend: WeightTrend): string {
  switch (trend.direction) {
    case "up":
      return "Tendencia al alza";
    case "down":
      return "Tendencia a la baja";
    case "stable":
      return "Estable";
    case "insufficient_data":
      return trend.sample_count === 1
        ? "Se necesita al menos 2 registros"
        : "Sin registros en el periodo";
  }
}

interface GoalEditorCardProps {
  goalConfig: GoalConfig;
  isHydrated: boolean;
  pendingOutboxCount: number;
  onUpdateGoal: (patch: PatchGoalConfigInput) => ActionResult<GoalConfig>;
}

function GoalEditorCard({
  goalConfig,
  isHydrated,
  pendingOutboxCount,
  onUpdateGoal,
}: GoalEditorCardProps) {
  const { colors } = useTheme();
  const [mode, setMode] = useState<GoalMode>(goalConfig.mode);
  const [kcalText, setKcalText] = useState(String(goalConfig.daily_kcal_target));
  const [proteinText, setProteinText] = useState(
    String(goalConfig.daily_protein_g_target)
  );
  const [waterText, setWaterText] = useState(
    String(goalConfig.daily_water_ml_target)
  );
  const [targetWeightText, setTargetWeightText] = useState(
    goalConfig.target_weight_kg !== undefined
      ? String(goalConfig.target_weight_kg)
      : ""
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const handleSaveGoal = () => {
    setFormError(null);
    setFormSuccess(null);

    const parsedKcal = parseDecimalInput(kcalText);
    const parsedProtein = parseDecimalInput(proteinText);
    const parsedWater = parseDecimalInput(waterText);
    const hasTargetWeight = targetWeightText.trim().length > 0;
    const parsedTargetWeight = hasTargetWeight
      ? parseDecimalInput(targetWeightText)
      : null;

    if (parsedKcal === null) {
      setFormError("Ingresa un número válido para la meta de calorías diarias.");
      return;
    }
    if (parsedProtein === null) {
      setFormError("Ingresa un número válido para la meta de proteína diaria.");
      return;
    }
    if (parsedWater === null) {
      setFormError("Ingresa un número válido para la meta de agua diaria.");
      return;
    }
    if (hasTargetWeight && parsedTargetWeight === null) {
      setFormError("El peso objetivo debe ser un número válido o quedar vacío.");
      return;
    }

    const patch: PatchGoalConfigInput = {
      mode,
      daily_kcal_target: parsedKcal,
      daily_protein_g_target: parsedProtein,
      daily_water_ml_target: Math.round(parsedWater),
      target_weight_kg: hasTargetWeight ? (parsedTargetWeight ?? undefined) : null,
    };

    const result = onUpdateGoal(patch);
    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setFormSuccess("Metas actualizadas y guardadas localmente.");
  };

  const handleApplyGainPreset = () => {
    setFormError(null);
    setFormSuccess(null);

    const result = onUpdateGoal({
      mode: DEFAULT_GOAL_PRESET.mode,
      daily_kcal_target: DEFAULT_GOAL_PRESET.daily_kcal_target,
      daily_protein_g_target: DEFAULT_GOAL_PRESET.daily_protein_g_target,
      daily_water_ml_target: DEFAULT_GOAL_PRESET.daily_water_ml_target,
      target_weight_kg: null,
    });

    if (!result.ok) {
      setFormError(result.error);
      return;
    }
    setMode(DEFAULT_GOAL_PRESET.mode);
    setKcalText(String(DEFAULT_GOAL_PRESET.daily_kcal_target));
    setProteinText(String(DEFAULT_GOAL_PRESET.daily_protein_g_target));
    setWaterText(String(DEFAULT_GOAL_PRESET.daily_water_ml_target));
    setTargetWeightText("");
    setFormSuccess("Preset inicial de subir de peso y masa muscular restaurado.");
  };

  return (
    <Card tone="default" style={styles.cardBlock}>
      <View style={styles.rowBetween}>
        <Badge label="Objetivos configurables" variant="primary" />
        <Text style={[typeScale.caption, { color: colors.textMuted }]}>
          {isHydrated ? formatOutboxStatus(pendingOutboxCount) : "Cargando…"}
        </Text>
      </View>

      <Text style={[typeScale.title, { color: colors.text }]}>
        Meta diaria de alimentación
      </Text>

      <View style={styles.field}>
        <Text style={[typeScale.label, { color: colors.text }]}>
          Modo de meta
        </Text>
        <View style={styles.modeColumn}>
          {GOAL_MODES.map((itemMode) => {
            const selected = mode === itemMode;
            return (
              <Pressable
                key={itemMode}
                onPress={() => setMode(itemMode)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`Modo de meta: ${GOAL_MODE_LABELS[itemMode]}`}
                style={[
                  styles.modeOption,
                  {
                    backgroundColor: selected
                      ? colors.primarySoft
                      : colors.surfaceMuted,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
              >
                <Feather
                  name={selected ? "check-circle" : "circle"}
                  size={18}
                  color={selected ? colors.primary : colors.textMuted}
                />
                <Text
                  style={[
                    typeScale.body,
                    {
                      color: selected ? colors.primary : colors.text,
                      fontWeight: selected ? "600" : "400",
                      flex: 1,
                    },
                  ]}
                >
                  {GOAL_MODE_LABELS[itemMode]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.twoCol}>
        <View style={[styles.field, styles.halfCol]}>
          <Text style={[typeScale.label, { color: colors.text }]}>
            Calorías diarias (kcal)
          </Text>
          <TextInput
            value={kcalText}
            onChangeText={setKcalText}
            keyboardType="decimal-pad"
            placeholder="2700"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Meta de calorías diarias en kilocalorías"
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
          <Text style={[typeScale.label, { color: colors.text }]}>
            Proteína diaria (g)
          </Text>
          <TextInput
            value={proteinText}
            onChangeText={setProteinText}
            keyboardType="decimal-pad"
            placeholder="140"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Meta de proteína diaria en gramos"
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
          <Text style={[typeScale.label, { color: colors.text }]}>
            Agua diaria (ml)
          </Text>
          <TextInput
            value={waterText}
            onChangeText={setWaterText}
            keyboardType="number-pad"
            placeholder="2500"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Meta de agua diaria en mililitros"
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
            Peso objetivo (kg, opcional)
          </Text>
          <TextInput
            value={targetWeightText}
            onChangeText={setTargetWeightText}
            keyboardType="decimal-pad"
            placeholder="Ej. 75.0"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Peso objetivo en kilogramos, opcional"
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

      {formError ? (
        <Text
          accessibilityRole="alert"
          style={[typeScale.caption, { color: colors.danger }]}
        >
          {formError}
        </Text>
      ) : null}

      {formSuccess ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[typeScale.caption, { color: colors.success }]}
        >
          {formSuccess}
        </Text>
      ) : null}

      <View style={styles.actionsRow}>
        <Pressable
          onPress={handleSaveGoal}
          accessibilityRole="button"
          accessibilityLabel="Guardar configuración de metas"
          style={[styles.primaryButton, { backgroundColor: colors.primary }]}
        >
          <Text style={[typeScale.label, { color: colors.primaryText, fontWeight: "600" }]}>
            Guardar metas
          </Text>
        </Pressable>

        <Pressable
          onPress={handleApplyGainPreset}
          accessibilityRole="button"
          accessibilityLabel="Restaurar preset inicial de subir peso y masa muscular"
          style={[
            styles.secondaryButton,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[typeScale.label, { color: colors.text }]}>
            Restaurar preset
          </Text>
        </Pressable>
      </View>

      <Text style={[typeScale.caption, { color: colors.textMuted }]}>
        {NON_MEDICAL_NOTICE}
      </Text>
    </Card>
  );
}

export default function ProgressScreen() {
  const { colors, isDark, toggleScheme } = useTheme();
  const {
    isHydrated,
    storageError,
    authStatus,
    userEmail,
    syncStatus,
    syncError,
    lastSyncedAt,
    goalConfig,
    weightLogs,
    bowelLogs,
    pendingOutboxCount,
    todayDateISO,
    updateGoalConfig,
    deleteWeightLog,
    deleteBowelLog,
    syncNow,
    refreshData,
  } = useNutriTrack();

  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const trend7d = useMemo(
    () => computeWeightTrend(weightLogs, 7, todayDateISO),
    [weightLogs, todayDateISO]
  );

  const trend30d = useMemo(
    () => computeWeightTrend(weightLogs, 30, todayDateISO),
    [weightLogs, todayDateISO]
  );

  const recentWeightLogs = useMemo(() => weightLogs.slice(0, 10), [weightLogs]);
  const recentBowelLogs = useMemo(() => bowelLogs.slice(0, 10), [bowelLogs]);

  return (
    <ScreenContainer
      title="Progreso y metas"
      subtitle="Configura tus objetivos diarios y revisa tu tendencia personal."
      onRefresh={refreshData}
      rightAction={
        <Pressable
          onPress={toggleScheme}
          accessibilityRole="button"
          accessibilityLabel={
            isDark ? "Cambiar a tema claro" : "Cambiar a tema oscuro"
          }
          style={[
            styles.themeToggleButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Feather
            name={isDark ? "sun" : "moon"}
            size={16}
            color={colors.text}
          />
          <Text style={[typeScale.label, { color: colors.text }]}>
            {isDark ? "Claro" : "Oscuro"}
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

      {/* Cuenta y sincronización */}
      <Card tone="default" style={styles.cardBlock}>
        <View style={styles.rowBetween}>
          <Badge
            label={
              authStatus === "unconfigured"
                ? "Modo local"
                : authStatus === "signed_in"
                  ? syncStatus === "syncing"
                    ? "Sincronizando…"
                    : syncStatus === "error"
                      ? "Error de sincronización"
                      : "Sesión activa"
                  : "Sin sesión"
            }
            variant={
              authStatus === "signed_in"
                ? syncStatus === "error"
                  ? "accent"
                  : syncStatus === "syncing"
                    ? "water"
                    : "primary"
                : "neutral"
            }
          />
          <Text style={[typeScale.caption, { color: colors.textMuted }]}>
            {pendingOutboxCount === 1
              ? "1 operación pendiente"
              : `${pendingOutboxCount} operaciones pendientes`}
          </Text>
        </View>

        <View style={styles.field}>
          <Text style={[typeScale.title, { color: colors.text }]}>
            Cuenta y sincronización
          </Text>
          <Text style={[typeScale.caption, { color: colors.textMuted }]}>
            {authStatus === "unconfigured"
              ? "Supabase no está configurado en este entorno. Tus datos se guardan localmente sin errores."
              : authStatus === "signed_in"
                ? `${userEmail ?? "Cuenta conectada"} · Última sincronización: ${
                    lastSyncedAt
                      ? formatDateTimeShort(lastSyncedAt)
                      : "Aún sin sincronizar"
                  }`
                : "Inicia sesión para respaldar y sincronizar tus datos entre dispositivos."}
          </Text>
        </View>

        {syncError ? (
          <Text
            accessibilityRole="alert"
            style={[typeScale.caption, { color: colors.danger }]}
          >
            {syncError}
          </Text>
        ) : null}

        <View style={styles.actionsRow}>
          {authStatus === "signed_in" ? (
            <Pressable
              onPress={() => void syncNow()}
              disabled={syncStatus === "syncing"}
              accessibilityRole="button"
              accessibilityLabel="Sincronizar ahora con la nube"
              style={[
                styles.primaryButton,
                {
                  backgroundColor: colors.primary,
                  opacity: syncStatus === "syncing" ? 0.6 : 1,
                },
              ]}
            >
              <Text
                style={[
                  typeScale.label,
                  { color: colors.primaryText, fontWeight: "600" },
                ]}
              >
                {syncStatus === "syncing"
                  ? "Sincronizando…"
                  : "Sincronizar ahora"}
              </Text>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => setAccountModalOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Abrir configuración de cuenta y sincronización"
            style={[
              styles.secondaryButton,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={[typeScale.label, { color: colors.text }]}>
              {authStatus === "signed_in"
                ? "Gestionar cuenta"
                : authStatus === "unconfigured"
                  ? "Ver estado local"
                  : "Iniciar sesión / Cuenta"}
            </Text>
          </Pressable>
        </View>
      </Card>

      {/* Editor de metas: se reinicializa al completar la hidratación */}
      <GoalEditorCard
        key={`${goalConfig.id}-${isHydrated ? "hydrated" : "initial"}`}
        goalConfig={goalConfig}
        isHydrated={isHydrated}
        pendingOutboxCount={pendingOutboxCount}
        onUpdateGoal={updateGoalConfig}
      />

      {/* Tendencia de peso (7 y 30 días) */}
      <View style={styles.sectionBlock}>
        <Text style={[typeScale.section, { color: colors.text }]}>
          Tendencia de peso
        </Text>

        <View style={styles.twoCol}>
          {[
            { label: "Últimos 7 días", trend: trend7d },
            { label: "Últimos 30 días", trend: trend30d },
          ].map(({ label, trend }) => (
            <Card key={label} tone="default" style={styles.trendCard}>
              <Text style={[typeScale.label, { color: colors.textMuted }]}>
                {label}
              </Text>
              <Text style={[typeScale.metric, { color: colors.text }]}>
                {trend.latest_weight_kg !== null
                  ? `${trend.latest_weight_kg} kg`
                  : "Sin datos"}
              </Text>
              <Text style={[typeScale.caption, { color: colors.primary }]}>
                Variación: {formatDeltaKg(trend.delta_kg)} · Promedio:{" "}
                {trend.average_weight_kg !== null
                  ? `${trend.average_weight_kg} kg`
                  : "—"}
              </Text>
              <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                {formatTrendDirectionLabel(trend)} ({trend.sample_count}{" "}
                {trend.sample_count === 1 ? "registro" : "registros"})
              </Text>
            </Card>
          ))}
        </View>

        {goalConfig.target_weight_kg !== undefined ? (
          <Text style={[typeScale.caption, { color: colors.textMuted }]}>
            Peso objetivo configurado: {goalConfig.target_weight_kg} kg.
          </Text>
        ) : null}
      </View>

      {/* Historial reciente de peso */}
      <View style={styles.sectionBlock}>
        <Text style={[typeScale.section, { color: colors.text }]}>
          Historial reciente de peso
        </Text>

        {recentWeightLogs.length === 0 ? (
          <EmptyState
            icon="trending-up"
            title="Sin registros de peso todavía"
            description="Registra tu peso desde la pantalla Hoy para calcular automáticamente tus tendencias de 7 y 30 días."
          />
        ) : (
          <Card tone="default" style={styles.listCard}>
            {recentWeightLogs.map((entry, idx) => (
              <View
                key={entry.id}
                style={[
                  styles.historyRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm },
                ]}
              >
                <View style={styles.historyMain}>
                  <Text style={[typeScale.body, { color: colors.text, fontWeight: "600" }]}>
                    {entry.weight_kg} kg
                  </Text>
                  <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                    {formatDateTimeShort(entry.logged_at)}
                    {entry.note ? ` · ${entry.note}` : ""}
                  </Text>
                </View>
                <Pressable
                  onPress={() => deleteWeightLog(entry.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Eliminar registro de peso ${entry.weight_kg} kilogramos`}
                  style={[
                    styles.deleteBtn,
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
          </Card>
        )}
      </View>

      {/* Historial reciente de deposición */}
      <View style={styles.sectionBlock}>
        <Text style={[typeScale.section, { color: colors.text }]}>
          Historial reciente de deposición
        </Text>

        {recentBowelLogs.length === 0 ? (
          <EmptyState
            icon="activity"
            title="Sin registros de deposición todavía"
            description="Desde Hoy puedes registrar deposiciones en 2 toques usando la escala visual del 1 al 7."
          />
        ) : (
          <Card tone="default" style={styles.listCard}>
            {recentBowelLogs.map((entry, idx) => {
              const info = getBowelScaleInfo(entry.scale);
              return (
                <View
                  key={entry.id}
                  style={[
                    styles.historyRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm },
                  ]}
                >
                  <View style={styles.historyMain}>
                    <Text style={[typeScale.body, { color: colors.text, fontWeight: "600" }]}>
                      {info.shortLabel} · {info.description}
                    </Text>
                    <Text style={[typeScale.caption, { color: colors.textMuted }]}>
                      {formatDateTimeShort(entry.logged_at)}
                      {entry.note ? ` · ${entry.note}` : ""}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => deleteBowelLog(entry.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Eliminar registro de deposición ${info.shortLabel}`}
                    style={[
                      styles.deleteBtn,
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
        )}
      </View>
      <AccountSyncModal
        visible={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  themeToggleButton: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  cardBlock: {
    gap: spacing.md,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  field: {
    gap: spacing.xs,
  },
  modeColumn: {
    gap: spacing.sm,
  },
  modeOption: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  twoCol: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  halfCol: {
    flex: 1,
    minWidth: 160,
  },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  primaryButton: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radii.control,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButton: {
    minHeight: TOUCH_TARGET_MIN,
    borderRadius: radii.control,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  trendCard: {
    flex: 1,
    minWidth: 220,
    gap: spacing.xs,
  },
  listCard: {
    gap: spacing.sm,
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  historyMain: {
    flex: 1,
    gap: 2,
  },
  deleteBtn: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    borderRadius: radii.control,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
