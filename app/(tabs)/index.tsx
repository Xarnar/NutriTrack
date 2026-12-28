import React from "react";
import { Feather } from "@expo/vector-icons";
import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { ScreenContainer } from "@/components/ScreenContainer";
import { useTheme } from "@/theme/ThemeProvider";
import { radii, spacing, TOUCH_TARGET_MIN, typeScale } from "@/theme/tokens";

export default function TodayScreen() {
  const { colors, isDark, toggleScheme } = useTheme();

  return (
    <ScreenContainer
      title="Hoy"
      subtitle="Seguimiento personal de comidas, agua, deposición y peso."
      rightAction={
        <View style={styles.headerActions}>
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
      {/* Bloque protagonista: progreso de energía y proteína (sin 4 KPIs idénticos) */}
      <Card tone="default" style={styles.heroCard}>
        <View style={styles.rowBetween}>
          <Badge label="Meta: Subir peso y masa muscular" variant="primary" />
          <Text style={[typeScale.caption, { color: colors.textMuted }]}>Modo local</Text>
        </View>
        <View style={styles.metricRow}>
          <View style={styles.metricBlock}>
            <Text style={[typeScale.label, { color: colors.textMuted }]}>Energía de hoy</Text>
            <Text style={[typeScale.metric, { color: colors.text }]}>0 kcal</Text>
          </View>
          <View style={styles.metricDivider} />
          <View style={styles.metricBlock}>
            <Text style={[typeScale.label, { color: colors.textMuted }]}>Proteína</Text>
            <Text style={[typeScale.metric, { color: colors.text }]}>0 g</Text>
          </View>
          <View style={styles.metricDivider} />
          <View style={styles.metricBlock}>
            <Text style={[typeScale.label, { color: colors.textMuted }]}>Agua</Text>
            <Text style={[typeScale.metric, { color: colors.water }]}>0 ml</Text>
          </View>
        </View>
        <View
          style={[styles.progressTrack, { backgroundColor: colors.surfaceMuted }]}
          accessibilityRole="progressbar"
          accessibilityLabel="Progreso calórico diario: 0 por ciento"
        >
          <View style={[styles.progressFill, { backgroundColor: colors.primary, width: "0%" }]} />
        </View>
        <Text style={[typeScale.caption, { color: colors.textMuted }]}>
          Configura tus objetivos diarios exactos en Progreso y metas. Seguimiento personal, no consejo médico.
        </Text>
      </Card>

      {/* Acciones rápidas preparadas para 1-2 toques (persistencia entra en Sprint 4) */}
      <View style={styles.sectionBlock}>
        <Text style={[typeScale.section, { color: colors.text }]}>Registros rápidos</Text>
        <View style={styles.quickRow}>
          <View
            style={[
              styles.quickChip,
              { backgroundColor: colors.waterSoft, borderColor: colors.water },
            ]}
            accessibilityLabel="Botón rápido más 250 mililitros de agua (disponible en Sprint 4)"
          >
            <Feather name="droplet" size={16} color={colors.water} />
            <Text style={[typeScale.label, { color: colors.water }]}>+250 ml</Text>
          </View>
          <View
            style={[
              styles.quickChip,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            accessibilityLabel="Repetir comida frecuente (disponible en Sprint 4)"
          >
            <Feather name="repeat" size={16} color={colors.text} />
            <Text style={[typeScale.label, { color: colors.text }]}>Repetir comida</Text>
          </View>
          <View
            style={[
              styles.quickChip,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            accessibilityLabel="Registrar deposición (disponible en Sprint 4)"
          >
            <Feather name="activity" size={16} color={colors.text} />
            <Text style={[typeScale.label, { color: colors.text }]}>Deposición</Text>
          </View>
          <View
            style={[
              styles.quickChip,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            accessibilityLabel="Registrar peso (disponible en Sprint 4)"
          >
            <Feather name="bar-chart-2" size={16} color={colors.text} />
            <Text style={[typeScale.label, { color: colors.text }]}>Peso</Text>
          </View>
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
          Aquí verás una sugerencia rotativa cruzando tu despensa actual con el tiempo que tengas disponible.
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

      <EmptyState
        icon="clipboard"
        title="Todavía no hay comidas registradas hoy"
        description="En cuanto activemos el motor de dominio y la cola offline-first (Sprints 2–4), podrás registrar comidas, agua, deposiciones y peso en 1 o 2 toques."
        hint="Base visual lista con tokens de DESIGN.md."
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
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  metricBlock: {
    minWidth: 92,
    gap: 2,
  },
  metricDivider: {
    width: 1,
    height: 36,
    backgroundColor: "rgba(128, 128, 128, 0.2)",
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
});
