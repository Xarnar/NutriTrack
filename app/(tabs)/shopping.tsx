import React from "react";
import { EmptyState } from "@/components/EmptyState";
import { ScreenContainer } from "@/components/ScreenContainer";

export default function ShoppingScreen() {
  return (
    <ScreenContainer
      title="Compras"
      subtitle="Lista generada a partir de tu plan de comidas menos lo que ya tienes en despensa."
    >
      <EmptyState
        icon="check-square"
        title="No hay artículos pendientes por comprar"
        description="Cuando tengas un plan de comidas y tu despensa cargada, NutriTrack calculará automáticamente qué te falta para ir al supermercado incluso sin conexión."
        hint="Generador de lista de compras programado para el Sprint 2 y pantalla interactiva en el Sprint 5."
      />
    </ScreenContainer>
  );
}
