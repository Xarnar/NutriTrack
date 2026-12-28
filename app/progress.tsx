import React from "react";
import { Text } from "react-native";
import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { EmptyState } from "@/components/EmptyState";
import { ScreenContainer } from "@/components/ScreenContainer";
import { useTheme } from "@/theme/ThemeProvider";
import { typeScale } from "@/theme/tokens";

export default function ProgressScreen() {
  const { colors } = useTheme();

  return (
    <ScreenContainer
      title="Progreso y metas"
      subtitle="Tendencia de peso y objetivos configurables de alimentación."
    >
      <Card tone="primary">
        <Badge label="Preset inicial" variant="primary" />
        <Text style={[typeScale.title, { color: colors.text }]}>
          Subir de peso y masa muscular
        </Text>
        <Text style={[typeScale.body, { color: colors.textMuted }]}>
          La aplicación también soportará metas de mantener o bajar de peso. Todos los cálculos son de seguimiento personal y no reemplazan orientación médica.
        </Text>
      </Card>

      <EmptyState
        icon="trending-up"
        title="Sin registros de peso todavía"
        description="Aquí aparecerá tu historial diario y la tendencia de peso semanal junto con el editor de metas de calorías, proteína y agua."
        hint="Se habilitará en los Sprints 2 y 4."
      />
    </ScreenContainer>
  );
}
