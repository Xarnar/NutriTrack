import React from "react";
import { StyleSheet, View } from "react-native";
import { Badge } from "@/components/Badge";
import { EmptyState } from "@/components/EmptyState";
import { ScreenContainer } from "@/components/ScreenContainer";
import { spacing } from "@/theme/tokens";

export default function RecipesScreen() {
  return (
    <ScreenContainer
      title="Recetas"
      subtitle="Pasos claros para aprender a cocinar, con tiempo, dificultad y compatibilidad con tu despensa."
    >
      <View style={styles.filters}>
        <Badge label="Rápida" variant="primary" />
        <Badge label="Media" variant="neutral" />
        <Badge label="Elaborada" variant="neutral" />
        <Badge label="Apta para meal prep" variant="accent" />
      </View>

      <EmptyState
        icon="book-open"
        title="Tu recetario está vacío"
        description="Aquí podrás guardar recetas con ingredientes, pasos detallados, porciones, tiempo de preparación (prep_minutes), dificultad, etiqueta de meal prep y macros estimados."
        hint="El cruce con inventario y la rotación anti-repetición se implementan en el Sprint 2 y la pantalla completa en el Sprint 5."
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
});
